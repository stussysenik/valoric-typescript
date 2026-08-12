# apps/ — generated-app output / projections (NOT a car-part)

OWNS:
`apps/` is **not a car-part**; it is the *output side* of the projection pipeline —
the place emitted, runnable apps land. Each subfolder is one generated projection
that consumes the codex, not a producer of product logic. Per-app pattern (e.g.
`rung-01/`, `rung-06/`, `convergence-demo/`, `showcase/`, `model-contract/`,
`launch/`, `media-factory/`, `intake/`, `direct-create/`): a `document.ts` that
builds the canonical log through `ts/canvas/binding.ts` (`LogEngine`, `foldEvents`),
an `emit.ts` that folds + validates + calls an adapter emitter (e.g.
`emitReactFiles` from `ts/adapters/react/emit.ts`) writing to `emitted/` or
`dist/`, and a `build.sh`. `model-contract/` additionally owns the
provider/quality/review-packet pipeline (`brief.ts`, `quality.ts`,
`review-packet.ts`, `live-loop.ts`). `showcase/` owns `verify-emit.sh` +
`compare-runs.sh`.

REFUSES:
- Apps do not own product logic — they consume `ts/adapters/*` emitters and
  `ts/canvas/binding.ts`.
- Each app carries its own refusal boundary (e.g. `rung-01/document.ts`
  `refuseOpaque` refuses `wire:`, `motion:`, `expr/` by name with zero bytes;
  `apps/launch/REFUSALS.md`; `apps/model-contract/brief.ts` refuses
  `brief_empty`/`brief_too_long`).
- An app never invents a target — it emits only through a registered adapter.

INTERFACE:
Apps import outward only:
- Emitters: `import { emitReactFiles } from '../../ts/adapters/react/emit.ts'`
- Core: `import { initWasm, foldEvents, validateState, LogEngine }
  from '../../ts/canvas/binding.ts'`
- Build/emit via each app's own `build.sh`; output to `emitted/` or `dist/`.

DONE-LIST:
No single cumulative `test apps` command. Each app leg is proven individually in
`verify.sh`:
- `bash apps/rung-01/build.sh && node --experimental-strip-types --test
  ts/test-rung-01.ts` (and rung-02, rung-03 similarly) — pointed document folds
  valid, emits deterministically, builds/serves, reopens to same events.
- `bash apps/rung-06/build.sh && node --experimental-strip-types --test
  apps/rung-06/test.ts` — one doc → react + svelte + vue.
- `bash apps/convergence-demo/build.sh && node --experimental-strip-types --test
  tests/convergence-demo.test.ts` — three-verb convergence.
- rung-05/08/09/10/11/12 via their own `leg.sh`; showcase via
  `apps/showcase/verify-emit.sh`.
- `NOT PROVEN`: the visual verdict of every emitted app is the user's, never the
  agent's.
