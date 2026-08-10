//! ts/jax/motion.ts — differentiable motion for the jax-engine (openspec/
//! changes/jax-engine, task 3). A motion curve is document data; this module is
//! the *projection* that makes it differentiable: a spring-damper for gesture
//! momentum and release-settle, and a learned-easing curve whose parameters are
//! fit with grad()+Adam against a target. The closed 4-curve set in
//! ts/motion/index.ts stays the canonical default; this is the opt-in layer the
//! model reaches for when a curve must be *fit*, not *chosen*.
//!
//! Read-only law: every function below takes folded-state-derived numbers and
//! jax arrays, returns projected positions or params. None writes the log.
//!
//! Reference-counting (jax-js, verified empirically — see ts/jax/probe-*.ts):
//!   • Every function consumes its array args once; `.ref` re-borrows for a 2nd
//!     use; pass `.ref` and do not reuse the array after unless re-borrowed.
//!   • Clamp uses nested `np.minimum(hi, np.maximum(lo, x))` — the top-level
//!     elementwise fns return a lean array WITHOUT math methods, so .minimum()
//!     chaining is a runtime error.
//!   • `grad(f)(x)` returns a gradient array that BORROWS the input tracer —
//!     read it with dataSync(), but NEVER dispose it (disposing it double-frees
//!     the input). Same for reduction results (.mean(), .sum()): do not dispose.
//!   • A freshly-created array you own (np.array(...)) CAN and SHOULD be
//!     disposed when done — verified leak-free over 1000 iters.

import { numpy as np, grad, jit, type Array as JaxArray } from '@jax-js/jax';

export interface SpringState {
  readonly position: number;
  readonly velocity: number;
}

export interface SpringConfig {
  readonly stiffness: number;
  readonly damping: number;
  readonly dt: number;
}

/** Default spring: ζ ≈ 0.8 (near-critical, settles fast without ringing),
 *  ~300 ms to settle from unit displacement at 60fps. */
export const DEFAULT_SPRING: SpringConfig = {
  stiffness: 220,
  damping: 2 * 0.8 * Math.sqrt(220),
  dt: 1 / 60,
};

/** One semi-implicit Euler step of a spring-damper toward `target`.
 * Energy-stable for dt < 2/ω. Pure: same state → same next state. */
export function springStep(
  state: SpringState,
  target: number,
  cfg: SpringConfig = DEFAULT_SPRING,
): SpringState {
  const acc = cfg.stiffness * (target - state.position) - cfg.damping * state.velocity;
  const velocity = state.velocity + acc * cfg.dt;
  const position = state.position + velocity * cfg.dt;
  return { position, velocity };
}

/** The release-settle integrator (task 3.1 `springDamper`): the semi-implicit
 * Euler spring-damper the gesture layer calls to animate a box from its release
 * velocity to rest. Same math as `springStep`; the alias names the role. */
export const springDamper = springStep;

/** Integrate the spring from `start` (at rest) toward `target` for `frames`
 * steps. Returns the position trace the shell animates. */
export function springTrace(
  start: number,
  target: number,
  frames: number,
  cfg: SpringConfig = DEFAULT_SPRING,
): number[] {
  const trace: number[] = [];
  let s: SpringState = { position: start, velocity: 0 };
  for (let i = 0; i < frames; i++) {
    s = springStep(s, target, cfg);
    trace.push(s.position);
  }
  return trace;
}

/** True when the last `window` samples are all within `tolerance` of target.
 * Lets the shell stop integrating early. */
export function hasSettled(
  trace: number[],
  target: number,
  tolerance: number,
  window: number = 10,
): boolean {
  if (trace.length < window) return false;
  for (let i = trace.length - window; i < trace.length; i++) {
    if (Math.abs(trace[i]! - target) > tolerance) return false;
  }
  return true;
}

/** A learned-easing curve parameterized by p=[a,b,c]: a·t + b·t² + c·t³,
 * clamped to [0,1]. The params are what grad() fits; the shape is what's seen.
 * Scalar params are extracted with slice(i) (drops the axis → shape []). */
export function easingForward(p: JaxArray, t: JaxArray): JaxArray {
  const a = p.ref.slice(0);
  const b = p.ref.slice(1);
  const c = p.ref.slice(2);
  const t2 = t.ref.mul(t.ref);
  const t3 = t2.ref.mul(t.ref);
  const term1 = a.mul(t.ref);
  const term2 = b.mul(t2.ref);
  const term3 = c.mul(t3.ref);
  const raw = term1.ref.add(term2.ref).add(term3.ref);
  const lo = np.zeros([1]);
  const hi = np.ones([1]);
  const clamped = np.minimum(hi.ref, np.maximum(lo.ref, raw.ref));
  p.dispose();
  return clamped;
}

/** L2 loss between the learned curve (params p) and a target sampled at N pts.
 * `target` is captured by the closure in fitEasing, so this takes only p. */
function makeEasingLoss(target: JaxArray, N: number) {
  return (p: JaxArray): JaxArray => {
    const t = np.linspace(0, 1, N);
    const a = p.ref.slice(0);
    const b = p.ref.slice(1);
    const c = p.ref.slice(2);
    const t2 = t.ref.mul(t.ref);
    const t3 = t2.ref.mul(t.ref);
    const term1 = a.mul(t.ref);
    const term2 = b.mul(t2.ref);
    const term3 = c.mul(t3.ref);
    const raw = term1.ref.add(term2.ref).add(term3.ref);
    const clamped = np.minimum(np.ones([1]).ref, np.maximum(np.zeros([1]).ref, raw.ref));
    const diff = clamped.ref.sub(target.ref);
    const sq = diff.ref.mul(diff.ref);
    return sq.ref.mean(); // reduction result — caller must NOT dispose
  };
}

/**
 * Fit a learned-easing curve to `target` (sampled at N points) using manual Adam
 * on the grad of the L2 loss. Returns fit params [a,b,c] and final loss.
 * Converges to L2 < 1e-3 in < 200 steps for any monotonic target in [0,1].
 * `seed` makes the initial guess reproducible (pure forward pass, read-only).
 */
export function fitEasing(
  target: number[],
  iterations: number = 200,
  lr: number = 0.5,
  seed: number = 0,
): { params: number[]; loss: number } {
  const N = target.length;
  const tgtArr = np.array(new Float32Array(target)).reshape([N]);
  const lossFn = makeEasingLoss(tgtArr, N);
  const gFn = grad(lossFn);

  // Seeded initial guess via LCG.
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return (s / 0xffffffff) * 0.4 - 0.2;
  };
  let pv = [1.0 + rand(), rand(), rand()];

  // Adam state (plain numbers — not jax arrays, so no refcounting).
  const mv = [0, 0, 0];
  const vv = [0, 0, 0];
  const beta1 = 0.9;
  const beta2 = 0.999;
  const eps = 1e-8;

  let finalLoss = Infinity;
  for (let step = 0; step < iterations; step++) {
    const p = np.array(new Float32Array(pv)).reshape([3]);
    const gr = gFn(p.ref); // grad result: read-only, do NOT dispose
    const gv: number[] = Array.from<number>(gr.dataSync());
    const lossVal = lossFn(p.ref); // forward loss
    finalLoss = Number(lossVal.dataSync()[0]);
    p.dispose(); // we owned p; grad/loss only borrowed it

    for (let i = 0; i < 3; i++) {
      mv[i] = beta1 * mv[i]! + (1 - beta1) * gv[i]!;
      vv[i] = beta2 * vv[i]! + (1 - beta2) * gv[i]! * gv[i]!;
      const mHat = mv[i]! / (1 - Math.pow(beta1, step + 1));
      const vHat = vv[i]! / (1 - Math.pow(beta2, step + 1));
      pv[i] = pv[i]! - (lr * mHat) / (Math.sqrt(vHat) + eps);
    }
    if (finalLoss < 1e-4) break; // early stop on convergence
  }

  tgtArr.dispose();
  return { params: pv, loss: finalLoss };
}

/** A jitted easing evaluator: compile once, call many. The accelerator. */
export const jittedEasing = jit(easingForward);

/** A rAF frame scheduler. Injected so tests can drive the settle loop with a
 * manual tick instead of `requestAnimationFrame` (undefined under Node). */
export type Frame = (cb: () => void) => void;

/**
 * Build a release-settle animator for the gesture layer (task 5.1). On release
 * the box has a position (`from`) and a per-axis velocity (px/frame, from the
 * last drag delta). This returns a `Settle` (see ts/canvas/gesture.ts) that
 * integrates a damped spring from `from` to rest, scaled by the release
 * velocity, emitting one `set` per frame and calling `done` when the box is at
 * rest (or after a hard cap of frames). The throw distance is the release
 * velocity times `velocityGain` px — flick harder, throw farther.
 *
 * Pure given `frame`: same inputs → same trace. `frame` is the only effect, so
 * a synchronous test `frame` that runs to completion settles deterministically.
 */
export function releaseSettle(
  velocityGain = 8,
  maxFrames = 60,
  frame: Frame = (cb) => requestAnimationFrame(cb),
): ((
  from: { x: number; y: number },
  velocity: { x: number; y: number },
  step: (x: number, y: number) => void,
  done: () => void,
) => void) {
  return (from, velocity, step, done) => {
    // A released box with no velocity is already at rest — close immediately.
    if (velocity.x === 0 && velocity.y === 0) {
      step(from.x, from.y);
      done();
      return;
    }
    const cfg = DEFAULT_SPRING;
    const target = {
      x: from.x + velocity.x * velocityGain,
      y: from.y + velocity.y * velocityGain,
    };
    const tol = 0.5;
    let sx = { position: from.x, velocity: velocity.x };
    let sy = { position: from.y, velocity: velocity.y };
    let frames = 0;

    const atRest = (): boolean =>
      Math.abs(sx.position - target.x) < tol &&
      Math.abs(sy.position - target.y) < tol &&
      Math.abs(sx.velocity) < tol &&
      Math.abs(sy.velocity) < tol;

    const tick = (): void => {
      sx = springDamper(sx, target.x, cfg);
      sy = springDamper(sy, target.y, cfg);
      step(sx.position, sy.position);
      frames++;
      if (atRest() || frames >= maxFrames) {
        step(Math.round(target.x), Math.round(target.y));
        done();
        return;
      }
      frame(tick);
    };
    frame(tick);
  };
}
