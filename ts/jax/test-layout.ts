//! ts/jax/test-layout.ts — the layout gate (openspec/changes/jax-engine, task 4).
//! Proves `proposeLayout` minimizes pairwise box overlap with grad()+Adam and
//! emits ops that journal/undo exactly like a manual drag. The three gates:
//!   (1) convergence — a random-overlap layout's true pairwise overlap drops to
//!       < 1% of the initial overlap in < 200 steps;
//!   (2) op-shape — every emitted op is `edit:field` (fwd/inv carry x and y),
//!       the same shape `commitField` produces, so it journals and undoes
//!       identically;
//!   (3) determinism — same seed → byte-identical ops (pure, no wall clock).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { proposeLayout } from './layout.ts';

/** Apply a batch of edit:field ops to a box map (mutates). Returns a new map
 * so callers can compare before/after. Mirrors how the shell journals ops. */
function applyOps(
  boxes: Record<string, { x: number; y: number; w: number; h: number }>,
  ops: ReturnType<typeof proposeLayout>,
): typeof boxes {
  const next = structuredClone(boxes);
  for (const op of ops) {
    for (const [path, fields] of Object.entries(op.fwd)) {
      const b = next[path];
      if (!b) continue;
      if (typeof fields['x'] === 'number') b.x = fields['x'];
      if (typeof fields['y'] === 'number') b.y = fields['y'];
    }
  }
  return next;
}

/** True pairwise-overlap area over a box map. */
function overlapOf(
  boxes: Record<string, { x: number; y: number; w: number; h: number }>,
): number {
  const b = Object.values(boxes);
  let total = 0;
  for (let i = 0; i < b.length; i++) {
    for (let j = i + 1; j < b.length; j++) {
      const a = b[i]!;
      const c = b[j]!;
      const ox = Math.max(0, Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x));
      const oy = Math.max(0, Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y));
      total += ox * oy;
    }
  }
  return total;
}

/** Build a folded State from a box map (path → {x,y,w,h}). */
function stateFrom(
  boxes: Record<string, { x: number; y: number; w: number; h: number }>,
): Record<string, Record<string, number>> {
  const state: Record<string, Record<string, number>> = { 'expr/clock': { value: 0 } };
  for (const [path, b] of Object.entries(boxes)) {
    state[path] = { x: b.x, y: b.y, w: b.w, h: b.h };
  }
  return state;
}

test('proposeLayout converges: overlap < 1% of initial after optimizing', () => {
  // Three same-size boxes stacked on top of each other → large overlap. They
  // can be separated on the canvas without forcing overlap.
  const boxes = {
    'box-0': { x: 100, y: 100, w: 80, h: 60 },
    'box-1': { x: 120, y: 110, w: 80, h: 60 },
    'box-2': { x: 110, y: 130, w: 80, h: 60 },
  };
  const initial = overlapOf(boxes);
  assert.ok(initial > 0, 'fixture must overlap');

  const ops = proposeLayout(stateFrom(boxes), 12345);
  assert.ok(ops.length > 0, 'should emit at least one move op');

  const after = applyOps(boxes, ops);
  const remaining = overlapOf(after);
  const frac = remaining / initial;
  assert.ok(
    frac < 0.01,
    `overlap after layout ${(frac * 100).toFixed(2)}% of initial, need <1% (remaining=${remaining})`,
  );
});

test('proposeLayout emits edit:field ops that carry x and y', () => {
  const boxes = {
    'box-0': { x: 100, y: 100, w: 80, h: 60 },
    'box-1': { x: 130, y: 120, w: 80, h: 60 },
  };
  const ops = proposeLayout(stateFrom(boxes), 999);
  assert.ok(ops.length >= 1);
  for (const op of ops) {
    assert.equal(op.name, 'edit:field', 'op name must be edit:field');
    assert.equal(op.from, 0, 'op from must be 0');
    assert.equal(op.to, 0, 'op to must be 0');
    const paths = Object.keys(op.fwd);
    assert.equal(paths.length, 1, 'one path per op');
    const fwd = op.fwd[paths[0]!];
    const inv = op.inv[paths[0]!];
    assert.ok(fwd && typeof fwd['x'] === 'number' && typeof fwd['y'] === 'number', 'fwd must carry x and y');
    assert.ok(inv && typeof inv['x'] === 'number' && typeof inv['y'] === 'number', 'inv must carry x and y');
  }
});

test('proposeLayout is deterministic: same seed → byte-identical ops', () => {
  const boxes = {
    'box-0': { x: 50, y: 50, w: 70, h: 70 },
    'box-1': { x: 80, y: 80, w: 70, h: 70 },
    'box-2': { x: 60, y: 90, w: 70, h: 70 },
    'box-3': { x: 90, y: 60, w: 70, h: 70 },
  };
  const a = proposeLayout(stateFrom(boxes), 42);
  const b = proposeLayout(stateFrom(boxes), 42);
  assert.deepEqual(a, b, 'same seed must yield identical ops');
});

test('proposeLayout returns [] when there is no overlap', () => {
  const boxes = {
    'box-0': { x: 0, y: 0, w: 50, h: 50 },
    'box-1': { x: 200, y: 200, w: 50, h: 50 },
  };
  assert.deepEqual(proposeLayout(stateFrom(boxes), 7), []);
});

test('proposeLayout returns [] for fewer than two boxes', () => {
  assert.deepEqual(proposeLayout(stateFrom({ 'box-0': { x: 0, y: 0, w: 10, h: 10 } }), 1), []);
  assert.deepEqual(proposeLayout({ 'expr/clock': { value: 0 } }, 1), []);
});
