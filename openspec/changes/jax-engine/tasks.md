# Tasks: jax-engine

One commit per task. One `tasks/session.log` line per commit. A task is closed only
when its gate exits 0 — never when it "looks right".

Release: **v0.3.x**, sits beside `canvas` and `motion`.

## 1. Dependency + backend (read-only seam)

- [x] 1.1 Add `@jax-js/jax` (done: pnpm, MIT, 0.1.21). Write `ts/jax/backend.ts`:
  device probe (`webgpu` > `wasm` > `cpu`), `device` export, `hasAccelerator()`,
  capability snapshot. No log access, no Op writes — a pure capability read.
  - Verify: `bash -lc 'test -f ts/jax/backend.ts && npx oxlint ts/jax/backend.ts && grep -q "export const device" ts/jax/backend.ts'`
- [x] 1.2 **Gate:** `backend.ts` imports `@jax-js/jax` and resolves in the build;
  `pnpm check` at zero with jax present. A unit test mocks no-device and asserts
  `hasAccelerator() === false` and the shell's scalar fallback fires.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/jax/test-backend.ts 2>&1 | tail -3 && pnpm check 2>&1 | tail -3'`

## 2. Jitted render hot path (scalar reference is canonical)

- [x] 2.1 Write `ts/jax/render.ts`: `jitRenderScene(state, clock)` — the scalar
  `renderScene` body wrapped in `jax.jit()`, box-count-gated (`< THRESHOLD` → scalar).
  The scalar path stays the default; the jit path is an opt-in accelerator.
  - Verify: `bash -lc 'test -f ts/jax/render.ts && npx oxlint ts/jax/render.ts && grep -q "jitRenderScene" ts/jax/render.ts'`
- [x] 2.2 **Gate:** seam test `ts/jax/test-render.ts` runs 10/100/1000-box documents
  through both `renderScene` and `jitRenderScene` on identical folded state and asserts
  `deepEqual`. Both legs (native + wasm32 where available). The cumulative gate is green.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/jax/test-render.ts 2>&1 | tail -3'`

## 3. Differentiable motion (spring + learned easing)

- [x] 3.1 Write `ts/jax/motion.ts`: `springDamper(target, stiffness, damping, dt)`,
  `learnedEasing(params)`, `fitEasing(target, iterations)`. Reads folded state,
  returns projected positions; no log writes. The closed 4-curve set in
  `ts/motion/index.ts` stays the canonical default.
  - Verify: `bash -lc 'test -f ts/jax/motion.ts && npx oxlint ts/jax/motion.ts && grep -q "springDamper" ts/jax/motion.ts'`
- [x] 3.2 **Gate:** `ts/jax/test-motion.ts` — spring settles to target within 1% in <
  60 frames and is energy-stable (no blow-up over 10k frames); `fitEasing` converges on
  a cubic-bezier target in < 200 Adam steps to L2 < 1e-3.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/jax/test-motion.ts 2>&1 | tail -3'`

## 4. Gradient-based auto-layout (proposes ops, never writes)

- [x] 4.1 Write `ts/jax/layout.ts`: `proposeLayout(state, seed)` — overlap/edge/spacing
  loss minimized with `grad` + Adam; returns `Op[]` of the same shape any drag produces.
  Seeded RNG for reproducible runs. The ops are proposed, not applied.
  - Verify: `bash -lc 'test -f ts/jax/layout.ts && npx oxlint ts/jax/layout.ts && grep -q "proposeLayout" ts/jax/layout.ts'`
- [x] 4.2 **Gate:** `ts/jax/test-layout.ts` — a random-overlap layout's loss drops to <
  1% in < 200 steps; the proposed ops journal through `journalOp` and undo exactly like
  a manual drag (the op-shape gate); a second run with the same seed is byte-identical.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/jax/test-layout.ts 2>&1 | tail -3'`

## 5. Wire into the shell (opt-in, fallback-safe)

- [x] 5.1 Wire `jitRenderScene` into `ts/canvas/render.ts` behind the box-count gate;
  wire `springDamper` into `ts/canvas/gesture.ts` for release-settle; add a
  "layout" command that calls `proposeLayout` and journals the result. The scalar path
  is unchanged when jax is off or below threshold.
  - Verify: `bash -lc 'grep -q "hasAccelerator\\|jitRenderScene" ts/canvas/render.ts && grep -q "springDamper" ts/canvas/gesture.ts'`
- [x] 5.2 **Gate:** the cumulative suite (`./verify.sh`) is green on a settled tree
      with jax present and wired; the scalar-fallback test asserts identical output when
      `hasAccelerator() === false`. A `REVIEW` line in `tasks/session.log` for the
      motion-feel and layout-quality verdicts (user acts, not gates).
  - Verify: `bash -lc './verify.sh 2>&1 | tail -5'`
