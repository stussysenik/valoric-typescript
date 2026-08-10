# Proposal: jax-engine — the projection-layer compute engine

> **Status:** proposal + spec + design. No code until the user approves.
> **Release:** v0.3.x — "motion is differentiable, the projection is GPU-jitted."
> **Depends on:** `canvas` (the face exists), `motion` (the verb exists), `design-system`
>   (tokens govern the projection).
> **Ladder justification:** the Framer verb ("describe motion over the document") is one of
>   the three product verbs, and today it is a closed 4-curve fixed-point table. jax-js is
>   the compute engine that makes motion differentiable (spring physics, learned easing),
>   the render hot path GPU-jitted (60 fps at box counts the scalar loop cannot hold), and
>   layout gradient-solvable (auto-layout without a second document model). The document
>   model stays deterministic and integer-only; jax-js is a pure projection accelerator.

## Strongest objection

The strongest objection is that an 80 KB ML framework in a document editor's render path is
speculative weight — `grad`/`jit`/`vmap` nobody asked for, when four fixed curves already
ship. The change answers with a boundary, not a feature list: jax-js never touches the log.
It is a **projection-layer accelerator** — it reads folded state as `Float32Array`, runs a
pure forward pass, and returns pixels. The canonical document stays i64/FX-4096/replayable
on both native and wasm32 legs exactly as today. jax-js is to this canvas what the GPU is to a
a game engine: an optional accelerator for the projection, never a second source of truth.

## Why

The motion verb is live and gated, but it is a closed table: four curves, fixed-point, no
physics. A user dragging a box and releasing expects momentum and settle; a user adding a
hundred boxes expects 60 fps; a user asking the model to "lay this out" expects the canvas to
solve constraints. None of that is reachable from a switch on a curve code. jax-js brings the
three capabilities the verb needs next, in 80 KB with zero deps, on WebGPU:

1. **Differentiable motion** — `grad()` makes a motion curve a function of parameters the
   model can propose and the type system can dispose of: spring stiffness, damping, learned
   easing. The curve that ships is still the closed set; jax-js is what you reach for when a
   curve needs to be *fit*, not *chosen*.
2. **Jitted render hot path** — `jit()` compiles the per-frame `evaluateState` projection
   (property resolution + easing + scene flatten) into one WebGPU kernel dispatch. The scalar
   loop stays the default and the deterministic reference; the jit path is an opt-in
   accelerator gated by box count, with a seam test proving the jitted projection matches the
   scalar one bit-for-bit on the same folded state.
3. **Gradient-based layout** — a pure function from a proposed layout to an overlap/edge
   loss, minimized with `grad` + optax (Adam), gives auto-layout without a constraint solver
   and without a second document model. The proposed layout is an op like any other; undo is
   the inverse; the log is unchanged in kind.

All three stay in the TS projection seam. None writes a byte to the document model. The
determinism gate (native == wasm32 == scalar projection) still closes; jax-js is an
accelerator *over* that invariant, not an exception to it.

## What Changes

- **`@jax-js/jax` dependency** (landed: pnpm, MIT, 80 KB gzip, zero deps, WebGPU/WASM).
- **`ts/jax/`** — the projection-layer compute seam, document-model-agnostic:
  - `ts/jax/motion.ts` — differentiable motion: spring-damper integration, learned-easing
    curves as parametric functions, `grad`-based curve fitting. Reads folded state, returns
    projected positions. The closed 4-curve set stays the canonical default.
  - `ts/jax/render.ts` — the jitted render hot path: `jit(evaluateState)` compiled to a
    WebGPU kernel, box-count-gated, seam-tested against the scalar `renderScene`.
  - `ts/jax/layout.ts` — gradient-based auto-layout: overlap/edge loss minimized with
    `grad` + Adam; proposes ops, never writes the log itself.
  - `ts/jax/backend.ts` — device selection (webgpu > wasm > cpu), capability probe,
    graceful fallback to scalar when no GPU exists.
- **The scalar path stays the default and the determinism reference.** jax-js activates only
  when the projection opts in (box count threshold, physics enabled, layout solve requested).
- **Seam tests** prove the jitted projection matches the scalar projection on identical
  folded state; the determinism gate still runs on both legs with jax present.

## What This Change Does Not Do

- **No new verbs.** Point, wire, motion stay the only three. jax-js accelerates the motion
  verb's projection; it does not add a fourth.
- **No document-model change.** The log stays i64/FX-4096. jax-js reads `Float32Array`
   snapshots of folded state; it never appends, never folds, never evaluates `evalAt`.
- **No second canvas.** The scalar `renderScene` stays the canonical projection. The jitted
   path is an accelerator over it, seam-tested to match.
- **No ML features in the product.** No inference, no model weights, no training data. jax-js
   is a compute engine (autodiff + jit + array ops), used here for physics and layout — the
   same math a physics engine uses, not a product capability.
- **No visual self-certification.** The user judges motion quality, fps, and layout; those
   are `REVIEW` sittings. Gates prove seam parity and box-count thresholds, never taste.

## Success criteria

- `@jax-js/jax` resolves in the build; `pnpm check` at zero with jax present.
- `ts/jax/backend.ts` probes webgpu/wasm/cpu and falls back to scalar when no accelerator
   exists (a test asserts the fallback path on a mocked-no-device).
- `ts/jax/render.ts` jit path matches `renderScene` bit-for-bit on 10/100/1000-box
   documents (seam test, both legs).
- `ts/jax/motion.ts` spring-damper settles to the target within 1% in < 60 frames and is
   energy-stable (no blow-up over 10k frames); learned-easing `grad`-fit converges on a
   target curve.
- `ts/jax/layout.ts` reduces a random-overlap layout's loss to < 1% in < 200 Adam steps;
   the proposed ops journal and undo exactly like any other op.
- The cumulative gate (`./verify.sh`) is green on a settled tree with jax present.

## NOT PROVEN

WebGPU performance on real user hardware (the 7000 GFLOP/s claim is the library's, on an M4
Max — measured here only as "the jit path matches scalar and the box-count gate fires"),
the *feel* of the spring-damper (a user act — physics that's numerically stable can still
feel wrong), the quality of auto-layout proposals (loss going to near-zero is not the same as
a layout a human would choose), and whether any of this moves the investor needle (a user
act, not a gate). Gates prove parity, stability, convergence, and thresholds — never the
face.

## Open questions for the user

- **Activation threshold.** Recommendation: jit path fires at > 64 boxes (the point where
  the scalar loop's per-frame cost crosses ~2 ms at 60fps on a mid-range machine — measurable,
  not a guess). *Confidence 0.6 — hardware-dependent, the number is a seed for measurement.*
- **Spring defaults.** Recommendation: critically-damped-adjacent (ζ = 0.8) with a ~300 ms
  settle; feels physical without ringing. *Confidence 0.5 — this is a taste call, a user act.*
- **Auto-layout scope.** Recommendation: first slice is overlap removal + equal-spacing on a
  single screen; cross-screen flow and alignment groups are follow-ups. *Confidence 0.7.*
