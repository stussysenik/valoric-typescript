# Design: jax-engine — projection-layer compute, document-model-agnostic

> **Change:** jax-engine
> **Release:** v0.3.x — "motion is differentiable, the projection is GPU-jitted"
> **Status:** design complete
> **Depends on:** canvas (face exists), motion (verb exists), design-system (tokens govern)

## The one principle

**The document model is the only source of truth; jax-js is an accelerator over its
projection.** The log stays i64/FX-4096/replayable on native and wasm32 exactly as today.
jax-js reads a `Float32Array` snapshot of folded state, runs a pure forward pass, and
returns pixels or proposed positions. It never appends, never folds, never touches `evalAt`.
A projection that cannot be proven bit-for-bit identical to the scalar reference does not
ship — parity is the gate, speed is the reward.

## Layer placement

```
┌───────────────────────────────────────────────────────────────┐
│ 5. FACE        ts/canvas/* — scalar renderScene is canonical; │
│                jit path is an opt-in accelerator over it      │
├───────────────────────────────────────────────────────────────┤
│ 4. JAX SEAM    ts/jax/{render,motion,layout,backend}.ts —     │
│                pure forward passes over Float32Array snapshots│
│                of folded state; no log access, no Op writes   │
├───────────────────────────────────────────────────────────────┤
│ 3. JAX-JS      @jax-js/jax — grad/jit/vmap over webgpu/wasm; │
│                MIT, 80KB, zero deps                           │
├───────────────────────────────────────────────────────────────┤
│ 2. FOLDED      State = fold(events) — i64/FX-4096, the only  │
│    STATE       authority jax-js is allowed to read (read-only)│
├───────────────────────────────────────────────────────────────┤
│ 1. LOG         append-only event log — jax-js has no handle   │
│                on it; the projection cannot mutate            │
└───────────────────────────────────────────────────────────────┘
```

## The jax seam — pure, read-only, seam-tested

Every module in `ts/jax/` obeys three laws:

1. **Read-only over folded state.** Input is a `Float32Array` (or a plain struct derived
   from folded state) — never the log, never an `Op` writer. The projection reads; it does
   not write.
2. **Pure forward pass.** Given the same folded state, the same output — always. No
   internal RNG, no time reads, no global counters. Randomness for layout initialization
   enters as an explicit seed parameter, so a run is reproducible and testable.
3. **Scalar reference is canonical.** Every jax-accelerated path has a scalar twin in
   `ts/canvas/`. A seam test feeds both the identical folded state and asserts bit-for-bit
   (render) or within tolerance (motion/layout) agreement. The jit path that does not match
   does not ship.

## Module shape

### `backend.ts` — device selection

Probes `webgpu` first, then `wasm`, then `cpu`; exposes `device` to the other modules and
`hasAccelerator(): boolean` to the shell. A mocked-no-device test proves the shell falls
back to scalar render. WebGPU is the recommended path (7000+ GFLOP/s matmul on M4 per the
library); wasm is the portable fallback; cpu is the deterministic debug path.

### `render.ts` — jitted render hot path

Exports `jitRenderScene(state, clock): Scene` — the scalar `renderScene` body wrapped in
`@jax-js/jax`'s `jit()`. Activation is gated: `if (boxCount < THRESHOLD) return
renderScene(state, clock)`. The seam test runs 10/100/1000-box documents through both paths
and asserts `deepEqual`. The jit path is an accelerator, not a replacement — when the gate
is below threshold or no accelerator exists, the scalar path runs and the product is
unchanged.

### `motion.ts` — differentiable motion

Exports:
- `springDamper(target, stiffness, damping, dt)` — semi-implicit Euler integration, the
  standard game-physics spring; settles to target, energy-stable. Used for gesture momentum
  and release-settle.
- `learnedEasing(params)` — a parametric curve `t -> [0,1]` whose parameters can be fit with
  `grad()` against a target easing (e.g. "match cubic-bezier(0.4, 0, 0.2, 1)"). The closed
  4-curve set stays the default; learned easing is opt-in.
- `fitEasing(target, iterations)` — `grad`-based curve fit using optax Adam; returns the
  params whose curve minimizes L2 distance to the target. Convergence is the gate.

All read folded state (the target position, the current clock) and return projected
positions. They do not write motion ops — the shell journals the resulting position as a
`motion:update` exactly as it does today.

### `layout.ts` — gradient-based auto-layout

Exports `proposeLayout(state, seed): Op[]` — a pure function that:
1. Reads box positions from folded state into a `Float32Array`.
2. Defines a scalar loss: pairwise overlap area + edge-alignment penalty + spacing variance.
3. Minimizes it with `grad()` + Adam over N steps (seeded RNG for the initial guess).
4. Returns the delta as a list of `move` ops — the same op shape any drag produces.

The ops are proposed, not applied. The shell journals them like any other; undo is the
inverse. The log kind is unchanged. The loss-is-near-zero gate proves convergence; the
layout-is-good verdict is the user's (`REVIEW`).

## The determinism gate, unchanged

The existing determinism gate (`replay(shuffle(events)) == replay(events)`, native == wasm32)
still closes. jax-js does not participate in the fold — it reads the folded result. Adding
jax-js cannot break replay because jax-js never sees the events. A new seam test proves the
jitted projection matches the scalar projection on the same folded state; this is a *parity*
gate, not a new determinism claim. The document model's determinism is untouched.

## Refusals (named, byte-neutral)

- `jax_no_accelerator` — no webgpu/wasm device; fall back to scalar (logged, not an error).
- `jax_jit_mismatch` — the jitted projection disagrees with the scalar reference on the
  same folded state; the jit path is disabled for that frame and the scalar path runs (a
  correctness fail-safe, not a silent wrong answer).
- `jax_layout_no_convergence` — Adam did not reduce the loss below threshold in N steps; the
  proposed ops are refused and the prior layout stands.
