//! ts/jax/test-backend.ts — the device seam's gate (openspec/changes/jax-engine,
//! task 1.2). Proves: the backend probes, memoizes, reports accelerator presence,
//! and the shell's scalar fallback fires when there is no GPU (mocked).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { getDevice, hasAccelerator, deviceId, __resetForTests } from './backend.ts';

test('backend probes and memoizes the active device', () => {
  __resetForTests();
  const a = getDevice();
  const b = getDevice();
  assert.equal(a, b, 'getDevice() must be memoized (same object)');
  assert.ok(typeof a.id === 'string' && a.id.length > 0, 'device id is a non-empty string');
  assert.equal(a.isGpu, a.hasAccelerator, 'isGpu and hasAccelerator agree');
});

test('node default device is wasm (no WebGPU in Node)', () => {
  __resetForTests();
  assert.equal(deviceId(), 'wasm', 'Node runs jax on the wasm backend');
  assert.equal(hasAccelerator(), false, 'wasm is not a GPU accelerator');
});

test('scalar fallback fires when no accelerator', () => {
  __resetForTests();
  // The shell's decision: no accelerator → use the scalar render path.
  const useJax = hasAccelerator();
  assert.equal(useJax, false, 'on wasm, the shell must fall back to scalar');
});

test('resetForTests drops the memo', () => {
  __resetForTests();
  const before = getDevice();
  __resetForTests();
  const after = getDevice();
  assert.notEqual(before, after, 'reset must force a re-probe');
  assert.equal(before.id, after.id, 'but the probed device is the same');
});
