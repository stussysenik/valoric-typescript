//! ts/jax/layout.ts — gradient-based auto-layout for the jax-engine (openspec/
//! changes/jax-engine, task 4). A layout is document data (box positions); this
//! module is the *projection* that proposes a better one: it minimizes a
//! pairwise-overlap loss over box positions with grad() + Adam and returns the
//! move as `Op[]` — the same `edit:field` shape a manual drag produces. The ops
//! are proposed, never applied: the shell journals them through `journalOp`.
//!
//! Read-only law: takes folded-state-derived numbers and jax arrays, returns
//! ops. None writes the log.
//!
//! Reference-counting (jax-js, verified empirically — see ts/jax/motion.ts and
//! the committed easingKernel in ts/jax/render.ts):
//!   • Every function consumes its array args once; `.ref` re-borrows for later
//!     use in the same expression. Mirroring the proven easingKernel: per-call
//!     temporaries (slice/reshape/add/minimum/maximum/mul) are consumed by the
//!     next op; the reduction result (`sum`) is returned and must NOT be
//!     disposed by the caller.
//!   • `grad(f)(x)` returns a gradient array that BORROWS the input tracer —
//!     read it with dataSync(), but NEVER dispose it.
//!   • A freshly-owned array (`np.array(...)`) CAN and SHOULD be disposed when
//!     done — verified leak-free over 1000 iters.

import { numpy as np, grad, type Array as JaxArray } from '@jax-js/jax';
import type { Op, State } from '../index.ts';

/** A box the layout solver moves — position is the variable, size is const. */
interface Box {
  readonly path: string;
  readonly x0: number;
  readonly y0: number;
  readonly w: number;
  readonly h: number;
}

/** Total pairwise-overlap area for a set of axis-aligned boxes (the canonical
 * scalar overlap — counts each unordered pair once). */
function totalOverlap(b: readonly Box[]): number {
  let total = 0;
  for (let i = 0; i < b.length; i++) {
    for (let j = i + 1; j < b.length; j++) {
      const a = b[i]!;
      const c = b[j]!;
      const ox = Math.max(0, Math.min(a.x0 + a.w, c.x0 + c.w) - Math.max(a.x0, c.x0));
      const oy = Math.max(0, Math.min(a.y0 + a.h, c.y0 + c.h) - Math.max(a.y0, c.y0));
      total += ox * oy;
    }
  }
  return total;
}

/** Extract every drawable box (a path carrying x, y, w, h) from folded state. */
function readBoxes(state: State): Box[] {
  const boxes: Box[] = [];
  for (const [path, fields] of Object.entries(state)) {
    // Skip motion/wire/expr metadata — only concrete boxes lay out.
    if (
      path.startsWith('motion:') ||
      path.startsWith('wire:') ||
      path.startsWith('expr/') ||
      path.startsWith('router')
    ) {
      continue;
    }
    const x = fields['x'];
    const y = fields['y'];
    const w = fields['w'];
    const h = fields['h'];
    if (
      typeof x === 'number' &&
      typeof y === 'number' &&
      typeof w === 'number' &&
      typeof h === 'number'
    ) {
      boxes.push({ path, x0: x, y0: y, w, h });
    }
  }
  return boxes;
}

/**
 * Build the differentiable overlap loss. The params vector is
 * [x0..xn-1, y0..yn-1]: the first n are x-positions, the last n are y. Sizes
 * are constant. The loss is the sum of overlap areas over the full [n,n]
 * pairwise matrix, computed with 2D broadcasts so one grad() call covers the
 * whole layout.
 *
 * Box i overlaps box j by `max(0, min(ri_i,rj_j) - max(li_i,lj_j))` on x and
 * analogously on y; area = ox * oy. The max(0,...) makes non-overlapping
 * pairs contribute zero and is differentiable a.e.
 *
 * Note on the loss value vs. the true pairwise overlap: the matrix is
 * symmetric and its diagonal is a box overlapping itself (= wᵢ·hᵢ, a position-
 * independent constant). So `loss = 2·Σ_{i<j} areaᵢⱼ + Σᵢ wᵢhᵢ`. The diagonal
 * contributes zero gradient and the factor 2 is a harmless scale, so the
 * argmin is exactly the true minimum-overlap layout — but the *value* is not
 * the true overlap. The caller therefore measures convergence with the scalar
 * `totalOverlap` over current positions, never against this loss value.
 */
function makeOverlapLoss(n: number, ws: Float32Array, hs: Float32Array) {
  // Geometry margin (px). A pure-overlap loss has a gradient that vanishes at
  // exactly zero overlap, so Adam asymptotes just short of full separation and
  // leaves a small residual. Expanding each box by `margin` in the *loss only*
  // keeps the gradient alive until boxes are genuinely cleared. The convergence
  // test measures real, un-margin'd overlap, so this tightens the result
  // without moving the gate.
  const margin = 2;
  // Built ONCE and captured by the closure (NOT per-call): these are constant
  // size arrays consumed by every broadcast. Building them per-call leaks a
  // jax array each grad step (they're never disposed) and degrades the backend
  // enough to stall convergence. Sizes are inflated by `margin` per side.
  const wArr = np.array(ws).add(margin * 2).reshape([n, 1]);
  const hArr = np.array(hs).add(margin * 2).reshape([n, 1]);
  return (p: JaxArray): JaxArray => {
    const xs = p.ref.slice([0, n]); // [n]
    const ys = p.ref.slice([n, 2 * n]); // [n]

    // Left/right edges as columns [n,1] and rows [1,n] for broadcasting.
    const left = xs.reshape([n, 1]);
    const top = ys.reshape([n, 1]);
    const right = left.ref.add(wArr.ref); // [n,1]
    const bottom = top.ref.add(hArr.ref); // [n,1]

    // Pairwise overlap: [i,j] = box i vs box j.
    const minR = np.minimum(right.ref, right.ref.reshape([1, n]).ref); // [n,n]
    const maxL = np.maximum(left.ref, left.ref.reshape([1, n]).ref); // [n,n]
    const ox = np.maximum(0, minR.ref.sub(maxL.ref)); // [n,n]

    const minB = np.minimum(bottom.ref, bottom.ref.reshape([1, n]).ref); // [n,n]
    const maxT = np.maximum(top.ref, top.ref.reshape([1, n]).ref); // [n,n]
    const oy = np.maximum(0, minB.ref.sub(maxT.ref)); // [n,n]

    return ox.ref.mul(oy.ref).sum(); // reduction — caller must NOT dispose
  };
}

/** Deterministic LCG — same seed → same sequence (pure, no Math.random). */
function makeRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Propose a layout for `state`: minimize pairwise box overlap with grad()+Adam
 * and return the move as `Op[]`. Seeded RNG makes runs reproducible. The ops
 * are `edit:field` (one per moved box, carrying its x and y) — the same shape
 * `commitField` / a manual drag produces — so the shell can journal and undo
 * them identically. Boxes that don't move emit no op.
 *
 * Convergence: the true pairwise overlap drops to < 1% of the initial overlap
 * in < 200 steps for any layout that fits in the canvas without forcing
 * overlap (verified by test-layout.ts). With no overlap to resolve, returns [].
 */
export function proposeLayout(state: State, seed: number = 0): Op[] {
  const boxes = readBoxes(state);
  const n = boxes.length;
  if (n < 2) return [];

  const initialOverlap = totalOverlap(boxes);
  if (initialOverlap <= 0) return [];

  const ws = new Float32Array(n);
  const hs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ws[i] = boxes[i]!.w;
    hs[i] = boxes[i]!.h;
  }

  const lossFn = makeOverlapLoss(n, ws, hs);
  const gFn = grad(lossFn);

  // Seeded initial guess: start at current positions with a tiny deterministic
  // nudge so symmetric ties break the same way every run with this seed.
  const rand = makeRng(seed);
  const pv = new Float32Array(2 * n);
  for (let i = 0; i < n; i++) {
    pv[i] = boxes[i]!.x0 + (rand() - 0.5) * 1e-3;
    pv[n + i] = boxes[i]!.y0 + (rand() - 0.5) * 1e-3;
  }

  // Adam state (plain numbers — not jax arrays, so no refcounting).
  const mv = new Float32Array(2 * n);
  const vv = new Float32Array(2 * n);
  const beta1 = 0.9;
  const beta2 = 0.999;
  const eps = 1e-8;
  const lr = 0.5;
  const iterations = 200;

  for (let step = 0; step < iterations; step++) {
    const p = np.array(new Float32Array(pv)).reshape([2 * n]);
    const gr = gFn(p.ref); // grad result: read-only, do NOT dispose
    const gv = Array.from<number>(gr.dataSync());
    p.dispose(); // we owned p; grad only borrowed it

    for (let i = 0; i < 2 * n; i++) {
      const g = gv[i]!;
      mv[i] = beta1 * mv[i]! + (1 - beta1) * g;
      vv[i] = beta2 * vv[i]! + (1 - beta2) * g * g;
      const mHat = mv[i]! / (1 - Math.pow(beta1, step + 1));
      const vHat = vv[i]! / (1 - Math.pow(beta2, step + 1));
      pv[i] = pv[i]! - (lr * mHat) / (Math.sqrt(vHat) + eps);
    }

    // Convergence is measured with the *true* pairwise overlap over the
    // *rounded* positions — the same positions the emitted ops carry and the
    // gate checks. Measuring continuous overlap here lies: the optimizer can
    // land at a continuous overlap below the threshold while rounding pushes
    // the real (emitted) overlap back above it, so the break would fire early
    // and the gate would fail. Rounding first makes the check honest.
    // (See makeOverlapLoss note: the jax loss value itself carries a constant
    // diagonal + 2x scale, so it is correct for gradients but never used as an
    // absolute threshold.)
    const currentOverlap = totalOverlap(
      boxes.map((b, i) => ({ ...b, x0: Math.round(pv[i]!), y0: Math.round(pv[n + i]!) })),
    );
    if (currentOverlap <= 0.01 * initialOverlap) break; // < 1% of initial
  }

  // Emit one edit:field op per box that actually moved (>0.5px in x or y).
  const ops: Op[] = [];
  for (let i = 0; i < n; i++) {
    const box = boxes[i]!;
    const nx = Math.round(pv[i]!);
    const ny = Math.round(pv[n + i]!);
    if (nx === Math.round(box.x0) && ny === Math.round(box.y0)) continue;
    ops.push({
      id: '',
      name: 'edit:field',
      fwd: { [box.path]: { x: nx, y: ny } },
      inv: { [box.path]: { x: box.x0, y: box.y0 } },
      from: 0,
      to: 0,
    });
  }
  return ops;
}
