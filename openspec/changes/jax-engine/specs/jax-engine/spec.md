# jax-engine Specification

The projection-layer compute engine. jax-js (`@jax-js/jax`) is an accelerator over the
document's projection — never over the document model. The log stays i64/FX-4096/replayable;
jax-js reads a `Float32Array` snapshot of folded state, runs a pure forward pass, and returns
pixels or proposed positions. Every jax-accelerated path has a scalar twin the seam test
proves it against. Parity is the gate; speed is the reward.

## ADDED Requirements

### Requirement: jax-js resolves and is seam-isolated

`@jax-js/jax` SHALL resolve in the build and every module in `ts/jax/` SHALL read only
folded state — never the log, never an `Op` writer. A test SHALL prove the dependency
imports and the seam modules compile and lint at zero with `pnpm check`.

#### Scenario: a fresh clone builds with jax present

- GIVEN a fresh clone that runs `pnpm install && pnpm build`
- WHEN the build runs
- THEN `@jax-js/jax` resolves and the `ts/jax/` modules compile
- AND `pnpm check` (oxlint + tsc) is at zero
- AND no module in `ts/jax/` imports the log engine or calls an op-writer

### Requirement: the backend probes devices and falls back to scalar

`ts/jax/backend.ts` SHALL probe `webgpu > wasm > cpu` in order and expose `device` and
`hasAccelerator()`. When no accelerator exists, the shell SHALL fall back to the scalar
render path and the product SHALL be unchanged — a test SHALL assert this fallback on a
mocked-no-device.

#### Scenario: a machine without WebGPU opens the canvas

- GIVEN a device with no webgpu/wasm JAX backend
- WHEN the shell mounts the canvas
- THEN `hasAccelerator()` is false
- AND the scalar `renderScene` runs
- AND the rendered output is byte-identical to the no-jax build

### Requirement: the jitted projection matches the scalar reference

`jitRenderScene` SHALL produce a `Scene` `deepEqual` to the scalar `renderScene` on
identical folded state, at 10/100/1000 boxes. The scalar path SHALL remain the default and
the deterministic reference; the jit path SHALL be an opt-in accelerator that fires only at
or above a box-count threshold. A mismatch SHALL disable the jit path for that frame and
fall back to scalar (correctness fail-safe).

#### scenario: a 200-box document renders through the jit path

- GIVEN a folded document with 200 boxes (above threshold) and an accelerator present
- WHEN the frame renders
- THEN `jitRenderScene` runs
- AND its output is `deepEqual` to `renderScene` on the same state and clock
- AND on a machine below threshold, the scalar path runs and output is unchanged

### Requirement: differentiable motion is stable and settles

`springDamper(target, stiffness, damping, dt)` SHALL settle the value to within 1% of
target in fewer than 60 frames and SHALL remain energy-stable (no blow-up) over 10k frames.
`fitEasing(target, iterations)` SHALL converge on a target easing curve to L2 < 1e-3 in <
200 Adam steps. The closed 4-curve set in `ts/motion/index.ts` stays the canonical default;
differentiable motion is opt-in.

#### scenario: the user releases a dragged box

- GIVEN a box the user dragged and released with residual velocity
- WHEN the release handler runs
- THEN `springDamper` integrates the settle over subsequent frames
- AND the box reaches within 1% of its rest position in < 60 frames
- AND the motion never rings or blows up

### Requirement: auto-layout proposes ops of the canonical shape

`proposeLayout(state, seed)` SHALL return a list of `Op[]` whose shape is identical to a
manual drag (same `fwd`/`inv` fields, journalable through `journalOp`, undoable to the
exact prior bytes). It SHALL reduce a random-overlap layout's loss to < 1% in < 200 Adam
steps. A second run with the same seed SHALL be byte-identical. The ops are proposed, not
applied — the shell journals them like any other.

#### scenario: the user asks the model to lay out a screen

- GIVEN a screen with overlapping boxes and a "layout" command
- WHEN the command runs
- THEN `proposeLayout` returns ops that, when journaled, remove the overlap
- AND undoing them restores the exact prior positions
- AND running the same command twice with the same seed produces the same ops

### Requirement: the determinism gate is unchanged

Adding jax-js SHALL NOT alter the document model's determinism: `replay(shuffle(events))
== replay(events)` and native == wasm32 SHALL both still close with jax present, because
jax-js never reads events or participates in the fold — it reads only the folded result.

#### scenario: jax is present during the determinism gate

- GIVEN jax-js installed and wired into the shell
- WHEN the determinism property test runs
- THEN it passes exactly as it did without jax
- AND the new jax parity gate (jitted == scalar) also passes
