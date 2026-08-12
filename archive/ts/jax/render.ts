//! ts/jax/render.ts — jitted render hot path for the jax-engine (openspec/
//! changes/jax-engine, task 2). The scalar `renderScene` in ts/canvas/render.ts is
//! canonical; this module is the read-only accelerator over it. The only thing
//! jitted here is the per-field easing kernel `easedValue` — box collection,
//! filtering, and sorting stay in the scalar path and are shared, so the two
//! paths cannot diverge on scene structure, only (not) on the easing math.
//!
//! The seam is the scalar `buildScene(resolved, ease)` + `resolveState()` from
//! ts/canvas/render.ts. Both paths resolve the document once (shared), then
//! evaluate animated fields with their own easing fn: scalar maps scalarEasing,
//! the jit path stacks the specs into Float32Arrays and runs one vectorized
//! kernel. The seam test (test-render.ts) feeds both the identical document and
//! asserts the resulting Scene is deepEqual — bit-for-bit parity is the gate.
//!
//! Why the gate (>64 boxes, hasAccelerator): below the threshold the jit
//! compile + dispatch cost exceeds the scalar loop, and on the wasm backend the
//! scalar path is already fast. The accelerator earns its keep on large scenes
//! with a GPU. When the gate is not met, the shell uses the scalar path and the
//! product is unchanged.

import { numpy as np, jit, type Array as JaxArray } from '@jax-js/jax';
import {
  resolveState,
  buildScene,
  scalarEasing,
  type EasingSpec,
  type Scene,
  type State,
} from '../canvas/render.ts';
import { hasAccelerator } from './backend.ts';

/** Box-count gate: below this the scalar path is faster (jit compile +
 * dispatch dominates). Verified as the crossover in the seam test harness. */
export const JIT_BOX_THRESHOLD = 64;

/** fx2 in jax float32: trunc(a*a / 4096). np.trunc == Math.trunc (verified). */
function fx4096(a: JaxArray): JaxArray {
  return np.trunc(a.ref.mul(a.ref).div(4096));
}

/** jax-js has no np.full([n], scalar); zeros+add is the portable equivalent. */
function fill(n: number, value: number): JaxArray {
  return np.zeros([n]).add(value);
}

/**
 * Vectorized easing over N fields, all in one pass. Mirrors the scalar
 * `easedValue` branch-for-branch: linear (curve 0), ease-in (1), ease-out (2),
 * ease-in-out (3). np.where selects per-element by curve id. Returns eased
 * absolute values (start + trunc((end-start)*eased/4096)).
 *
 * `clocks` is a per-element array (NOT a scalar) — each field animates on its
 * own timeline, so a single kernel call can batch a whole document whose
 * transitions started at different times. A scalar would collapse every field
 * to one clock and read every field as fully-settled or not-yet-started.
 *
 * Refcount: consumes its array args once; returns an owned result the caller
 * reads with dataSync() and must NOT dispose (kernel result borrowing tracers —
 * same rule as grad/jit results).
 */
function easingKernel(
  starts: JaxArray,
  ends: JaxArray,
  ats: JaxArray,
  curves: JaxArray,
  durations: JaxArray,
  clocks: JaxArray,
): JaxArray {
  const n = starts.shape[0]!; // non-empty (caller reshapes to [n], n>=1)

  // phase = max(0, min(duration, clock - at))
  const rawPhase = clocks.ref.sub(ats.ref);
  const phase = np.minimum(durations.ref, np.maximum(np.zeros([n]).ref, rawPhase.ref));
  // fx = trunc(phase * 4096 / duration)
  const fx = np.trunc(phase.ref.mul(4096).div(durations.ref));

  // curve 0 (linear): eased = fx
  const linear = fx.ref;

  // curve 1 (ease-in): eased = trunc(fx*fx/4096)
  const easeIn = fx4096(fx.ref);

  // curve 2 (ease-out): eased = 4096 - trunc((4096-fx)^2/4096)
  const easeOut = fill(n, 4096).ref.sub(fx4096(fill(n, 4096).ref.sub(fx.ref)).ref);

  // curve 3 (ease-in-out): fx<2048 ? trunc(fx^2/2048) : 4096-trunc((8192-2fx)^2/8192).
  // The high branch mirrors the scalar `FX - fx2(2*FX - 2*fx, 2*FX)` exactly: the
  // offset is 2*FX (8192), not FX, and the divisor is 2*FX (8192), not FX.
  const half = fill(n, 2048);
  const ioLow = np.trunc(fx.ref.mul(fx.ref).div(2048));
  const hiArg = fill(n, 8192).ref.sub(fx.ref.mul(2));
  const ioHigh = fill(n, 4096).ref.sub(np.trunc(hiArg.ref.mul(hiArg.ref).div(8192)));
  const isLo = half.ref.greater(fx.ref);
  const easeInOut = np.where(isLo.ref, ioLow.ref, ioHigh.ref);

  // Select by curve id.
  let eased = linear.ref;
  eased = np.where(curves.ref.equal(1).ref, easeIn.ref, eased.ref);
  eased = np.where(curves.ref.equal(2).ref, easeOut.ref, eased.ref);
  eased = np.where(curves.ref.equal(3).ref, easeInOut.ref, eased.ref);

  // value = start + trunc((end-start)*eased/4096)
  const span = ends.ref.sub(starts.ref);
  const value = starts.ref.add(np.trunc(span.ref.mul(eased.ref).div(4096)));

  // Guard 1 — the settled boundary. When clock-at >= duration the field is at
  // rest and the answer must be exactly `end`. In float64 (scalar) fx computes
  // to exactly 4096 here and the line above lands on `end`; in float32 the same
  // division truncates to 4095 and the result is 1 short of target — a settled
  // field that never quite arrives. rawPhase >= duration (all integers) is
  // rawPhase > duration-1.
  const settled = rawPhase.greater(durations.ref.sub(1));
  const settledValue = np.where(settled.ref, ends.ref, value.ref);

  // Guard 2 — zero (or negative) duration. The scalar returns `start`
  // unchanged; the kernel's fx divides by duration and would yield NaN. This
  // guard takes precedence over `settled` (a zero-duration field is not "at
  // rest at end" — it never started), matching the scalar's `duration <= 0`
  // short-circuit.
  const notStarted = durations.less(1);
  return np.where(notStarted.ref, starts.ref, settledValue.ref);
}

/** The jitted easing kernel: compile once, call per frame over all fields. */
export const jitEasing = jit(easingKernel);

/** Evaluate a batch of easing specs with the jitted kernel. Returns eased
 * values in the same order as `specs`. Pure: same specs → same result. */
export function batchEasingJIT(specs: readonly EasingSpec[]): number[] {
  const n = specs.length;
  if (n === 0) return [];
  const starts = new Float32Array(n);
  const ends = new Float32Array(n);
  const ats = new Float32Array(n);
  const curves = new Float32Array(n);
  const durations = new Float32Array(n);
  const clocks = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = specs[i]!;
    starts[i] = s.start;
    ends[i] = s.end;
    ats[i] = s.at;
    curves[i] = s.curve;
    durations[i] = s.duration;
    clocks[i] = s.clock;
  }
  const r = jitEasing(
    np.array(starts).reshape([n]),
    np.array(ends).reshape([n]),
    np.array(ats).reshape([n]),
    np.array(curves).reshape([n]),
    np.array(durations).reshape([n]),
    np.array(clocks).reshape([n]),
  );
  return Array.from(r.dataSync());
}

/**
 * Jitted render scene — the accelerator over `renderScene`. Resolves the
 * document once (shared with scalar), then evaluates animated fields through
 * the jit kernel. Returns a Scene deepEqual to the scalar path (parity is the
 * gate, asserted by test-render.ts). Falls back to scalar when below the
 * box threshold or when there is no accelerator.
 */
export function jitRenderScene(state: State): Scene {
  const clock = state['expr/clock']?.['value'] ?? 0;
  const resolved = resolveState(state, clock);

  if (resolved.anims.length === 0 || resolved.anims.length < JIT_BOX_THRESHOLD || !hasAccelerator()) {
    return buildScene(resolved, scalarEasing);
  }

  // Batch-animate every animated field in one jitted pass.
  const values = batchEasingJIT(resolved.anims.map((a) => a.spec));

  // Fill the placeholder animated fields with the batched values, then build
  // the scene. anims is [] so buildScene's easing fn is never invoked — the
  // resolved eval already holds the final numbers.
  const filled: Record<string, Record<string, number>> = {};
  for (const [path, fields] of Object.entries(resolved.eval)) {
    filled[path] = { ...fields };
  }
  for (let i = 0; i < resolved.anims.length; i++) {
    const a = resolved.anims[i]!;
    filled[a.path]![a.field] = values[i]!;
  }
  return buildScene({ eval: filled, anims: [] }, scalarEasing);
}
