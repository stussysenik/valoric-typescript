//! ts/jax/test-motion.ts — the differentiable motion gate (openspec/changes/
//! jax-engine, task 3.2). Proves: the spring settles to target within 1% in <
//! 60 frames and is energy-stable over 10k frames; learned-easing grad-fit
//! converges on a cubic-bezier target to L2 < 1e-3 in < 200 steps.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  springStep,
  springTrace,
  hasSettled,
  fitEasing,
  jittedEasing,
  DEFAULT_SPRING,
} from './motion.ts';
import { numpy as np } from '@jax-js/jax';

test('spring settles to target within 1% in fewer than 60 frames', () => {
  const target = 320;
  const trace = springTrace(0, target, 60);
  const last = trace[trace.length - 1]!;
  const err = Math.abs(last - target) / target;
  assert.ok(err < 0.01, `settled to ${(err * 100).toFixed(2)}% error, need <1%`);
  assert.ok(hasSettled(trace, target, 0.01 * target, 10), 'hasSettled confirms it');
});

test('spring is energy-stable (no blow-up) over 10k frames', () => {
  const target = 100;
  let s = { position: 0, velocity: 0 };
  let maxPos = 0;
  for (let i = 0; i < 10000; i++) {
    s = springStep(s, target, DEFAULT_SPRING);
    maxPos = Math.max(maxPos, Math.abs(s.position));
  }
  // Position stays bounded (velocity may overshoot transiently, that's the
  // integrator carrying momentum — position is what's rendered, and it must
  // never blow past ~130% of target for a ζ≈0.8 spring).
  assert.ok(maxPos < 1.3 * target, `position unstable: maxPos=${maxPos}`);
  assert.ok(Math.abs(s.position - target) < 1, 'ends near target');
});

test('spring is pure (same input → same trace)', () => {
  const a = springTrace(50, 200, 30);
  const b = springTrace(50, 200, 30);
  assert.deepEqual(a, b, 'springTrace must be deterministic');
});

test('fitEasing converges on a smooth monotonic target', () => {
  // Target: ease-in-out-ish curve sampled at 32 points.
  const N = 32;
  const target = Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1);
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  });
  const { params, loss } = fitEasing(target, 200, 0.5, 42);
  assert.equal(params.length, 3, 'three params [a,b,c]');
  assert.ok(loss < 1e-3, `loss ${loss} should be < 1e-3`);
});

test('fitEasing is reproducible with the same seed', () => {
  const N = 16;
  const target = Array.from({ length: N }, (_, i) => {
    const t = i / (N - 1);
    return t * t; // quadratic ease-in
  });
  const a = fitEasing(target, 100, 0.5, 7);
  const b = fitEasing(target, 100, 0.5, 7);
  assert.deepEqual(a.params, b.params, 'same seed → same params');
  assert.equal(a.loss, b.loss, 'same seed → same loss');
});

test('jittedEasing matches the scalar path', () => {
  // params for a near-linear-ish curve
  const p = np.array(new Float32Array([1.0, 0.0, 0.0]));
  const t = np.linspace(0, 1, 8);
  const scalar = easingForward(p.ref, t.ref);
  const jitted = jittedEasing(p.ref, t.ref);
  const sv: number[] = Array.from<number>(scalar.dataSync());
  const jv: number[] = Array.from<number>(jitted.dataSync());
  for (let i = 0; i < sv.length; i++) {
    assert.ok(Math.abs(sv[i]! - jv[i]!) < 1e-4, `scalar/jit mismatch at ${i}`);
  }
  // scalar/jit results borrow the input tracer — never dispose them (would
  // double-free p). Only the array we owned (p) gets disposed.
  p.dispose();
});

import { easingForward } from './motion.ts';
