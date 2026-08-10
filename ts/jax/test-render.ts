//! ts/jax/test-render.ts — the jitted render gate (openspec/changes/jax-engine,
//! task 2). Proves the jit easing kernel matches the scalar `easedValue`
//! bit-for-bit across all four curves and a range of clock values, and that
//! `jitRenderScene` returns a Scene deepEqual to scalar `renderScene` at
//! 10/100/1000 boxes. Parity is the gate; speed is the reward.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { renderScene } from '../canvas/render.ts';
import { batchEasingJIT, jitRenderScene } from './render.ts';
import { scalarEasing, type EasingSpec } from '../canvas/render.ts';
import { hasAccelerator, __resetForTests } from './backend.ts';

/** Build a document with `n` boxes, each with a moving x (animated field). */
function makeBoxDoc(n: number): Record<string, Record<string, number>> {
  const state: Record<string, Record<string, number>> = {
    'expr/clock': { value: 500 },
  };
  for (let i = 0; i < n; i++) {
    const path = `box-${String(i).padStart(5, '0')}`;
    state[path] = { x: 0, y: i * 10, w: 50, h: 30 };
    // animate x from 0 to 100, starting at t=0, curve varies by box
    state[`motion:${path}.x`] = {
      active: 1,
      start: 0,
      end: 100 + i,
      at: 0,
      curve: (i % 4) as 0 | 1 | 2 | 3,
      duration: 1000,
    };
  }
  return state;
}

test('batchEasingJIT matches scalarEasing for every curve', () => {
  const specs: EasingSpec[] = [];
  for (const curve of [0, 1, 2, 3]) {
    for (const clock of [0, 1, 250, 500, 750, 999, 1000, 1001]) {
      specs.push({ start: 0, end: 100, at: 0, curve, duration: 1000, clock });
      specs.push({ start: 50, end: 200, at: 100, curve, duration: 600, clock: clock + 100 });
    }
  }
  const jit = batchEasingJIT(specs);
  assert.equal(jit.length, specs.length, 'one result per spec');
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i]!;
    const expected = scalarEasing(s);
    assert.equal(jit[i], expected, `mismatch at ${i}: curve=${s.curve} clock=${s.clock} at=${s.at} dur=${s.duration} (got ${jit[i]}, want ${expected})`);
  }
});

test('scalar fallback: jitRenderScene equals renderScene when no accelerator (task 5.2)', () => {
  __resetForTests();
  assert.equal(hasAccelerator(), false, 'fixture runs on the wasm/non-GPU backend');
  // Below the box threshold OR without an accelerator, jitRenderScene takes the
  // scalar branch and must return a Scene deepEqual to the canonical renderScene
  // — the wiring's "scalar path is unchanged" contract. Probed at three sizes.
  for (const n of [10, 100, 1000]) {
    const state = makeBoxDoc(n);
    assert.deepEqual(jitRenderScene(state), renderScene(state), `fallback parity at ${n} boxes`);
  }
  __resetForTests();
});

test('batchEasingJIT handles zero-duration (returns start)', () => {
  const specs: EasingSpec[] = [
    { start: 42, end: 99, at: 0, curve: 1, duration: 0, clock: 500 },
  ];
  assert.deepEqual(batchEasingJIT(specs), [42]);
});

test('jitEasing kernel matches scalar for a 1000-element batch', () => {
  const n = 1000;
  const specs: EasingSpec[] = [];
  for (let i = 0; i < n; i++) {
    specs.push({
      start: i,
      end: i + 100,
      at: i % 200,
      curve: (i % 4) as 0 | 1 | 2 | 3,
      duration: 500 + (i % 500),
      clock: 750,
    });
  }
  const jit = batchEasingJIT(specs);
  for (let i = 0; i < n; i++) {
    assert.equal(jit[i], scalarEasing(specs[i]!), `kernel mismatch at ${i}`);
  }
});

for (const n of [10, 100, 1000]) {
  test(`jitRenderScene deepEqual renderScene at ${n} boxes`, () => {
    const state = makeBoxDoc(n);
    const scalar = renderScene(state);
    const jit = jitRenderScene(state);
    assert.deepEqual(jit, scalar, `scene mismatch at ${n} boxes`);
    assert.equal(scalar.boxes.length, n, `expected ${n} boxes`);
  });
}

test('jitRenderScene handles a document with no animated fields', () => {
  const state: Record<string, Record<string, number>> = {
    'expr/clock': { value: 0 },
    'box-0': { x: 10, y: 20, w: 30, h: 40 },
    'box-1': { x: 50, y: 60, w: 70, h: 80 },
  };
  assert.deepEqual(jitRenderScene(state), renderScene(state));
});

test('jitRenderScene respects the active router screen filter', () => {
  const state: Record<string, Record<string, number>> = {
    'expr/clock': { value: 0 },
    'router': { tag: 7, at: 1 },
    'router/0': { x: 0, y: 0, w: 100, h: 100 },
    'router/1': { x: 200, y: 0, w: 100, h: 100 },
  };
  const scalar = renderScene(state);
  const jit = jitRenderScene(state);
  assert.deepEqual(jit, scalar);
  // router at=1 → only router/1 renders
  assert.equal(scalar.boxes.length, 1);
  assert.equal(scalar.boxes[0]!.path, 'router/1');
});
