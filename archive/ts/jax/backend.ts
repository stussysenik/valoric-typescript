//! ts/jax/backend.ts — the jax-engine's device seam (openspec/
//! changes/jax-engine, task 1). jax-js is a projection-layer accelerator: it
//! reads folded state as Float32Array snapshots and runs pure forward passes.
//! This module is the only place that asks the hardware what it has; everything
//! else in ts/jax/ consumes the `device` and `hasAccelerator()` it exposes.
//!
//! Three read-only laws (design.md):
//!   1. reads only folded state — never the log, never an Op writer.
//!   2. pure forward pass — same input, same output, always.
//!   3. scalar reference is canonical — jax accelerates, never replaces.
//!
//! In Node the default device is `wasm`; WebGPU exists only in the browser.
//! `hasAccelerator()` is the shell's signal to use the scalar path when there
//! is no GPU — graceful degradation, never a hard failure.

import { defaultDevice } from '@jax-js/jax';

export interface DeviceInfo {
  readonly id: string;
  readonly isGpu: boolean;
  /** True when a GPU-backed device (webgpu/webgl) is the active default. */
  readonly hasAccelerator: boolean;
}

let cached: DeviceInfo | null = null;

/** Probe once, memoize: the active jax device and whether it is a GPU. */
export function getDevice(): DeviceInfo {
  if (cached) return cached;
  const id = defaultDevice();
  cached = {
    id,
    isGpu: id === 'webgpu' || id === 'webgl',
    hasAccelerator: id === 'webgpu' || id === 'webgl',
  };
  return cached;
}

/** Convenience: is there a GPU accelerator available? */
export function hasAccelerator(): boolean {
  return getDevice().hasAccelerator;
}

/** The raw device id string ('webgpu' | 'webgl' | 'wasm' | 'cpu'). */
export function deviceId(): string {
  return getDevice().id;
}

/** Test seam: drop the memo so the next getDevice() re-probes. */
export function __resetForTests(): void {
  cached = null;
}
