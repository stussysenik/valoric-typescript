# Spec: ir-optimization

> Status: proposed. Closes the two-IR defect documented in
> `DOCS/SYSTEM-RULES.md` SR-2.3. The canonical IR (`kernel.ir.Ir.App`) and the
> running IR (flat TS `State`) currently never meet; the Haxe `Emit` pipeline
> is orphaned from the running product. This spec makes the canonical IR the
> single seam every emitter and projection consumes.

## Traceability

- Vision: VISION-LOCK "one typed document", "Haxe is the first generated
  application projection", "a target change must not rewrite the IR".
- Governing rules: SR-2 (one canonical IR), SR-3 (gen/runtime contract),
  SR-4 (Haxe-first, target-replaceable).
- Consumes: `valoric/kernel/ir/Ir.hx`, `ts/canvas/binding.ts`,
  `valoric/kernel/emit/Emit.hx`, `ts/adapters/{react,flutter,svelte,vue}/emit.ts`,
  `ts/adapters/haxe/project.ts`.
- Produces: `State → App` converter; TS emitters routed through canonical IR;
  per-application Haxe projection (closes SR-4.1 / VISION-LOCK "NOT BUILT").
- Falsifier: a generated app whose Haxe projection is produced by the canonical
  `Emit` walk consuming the same `App` the running surface folds from — not a
  hand-coded fixture.

## Definitions

- **converter** — `State → App`. Pure. Deterministic. Refused (not coerced) when
  a `State` path has no canonical `App` representation.
- **canonical emitter** — the Haxe `Emit` walk (`Emit.hx`) consuming `App`.
- **adapter emitter** — a TS `ts/adapters/<target>/emit.ts` consuming `App`
  (after this spec) or `State` (before).

## Requirements

- [x] IR-1 A `State → App` converter MUST exist as a pure function
      `ts/ir/toApp(state: State): App | Refusal`. Every `State` path the running
      product produces (`wire:`, `expr/`, `content:`, node records) maps to an
      `App` construct or a named refusal (`projection_unsupported`) with the
      offending path.
      Verify: `node tests/ir/to-app.test.ts` (fixtures: the 9 node kinds, each
      `ActionData`, each `Fn`, clock, nested stacks, edges) — all green; a
      malformed path returns a refusal, not a crash.
      NOT PROVEN: that the converter is surjective onto every `App` the Haxe
      `Emit` accepts — round-trip parity is IR-4.

- [x] IR-2 The converter MUST NOT invent node kinds. If `State` encodes a kind
      outside the 9 `N*` constructors, the converter refuses
      (`projection_unknown_kind`) — it does not coerce to `NStack`.
      Verify: `node tests/ir/to-app.test.ts` feeds a foreign kind; expects a
      refusal whose `rule === 'projection_unknown_kind'`.

- [x] IR-3 Every TS adapter emitter (`ts/adapters/{react,flutter,svelte,vue}/`)
      MUST consume `App`, not `State`. Each adapter gains an `emitX(app: App)`
      entry; the old `emitX(state)` is removed or becomes a thin
      `toApp`→`emitX` wrapper used only by tests.
      Verify: `node tests/adapters/consume-app.test.ts` — each adapter compiles
      and emits against a fixture `App`; grep confirms no adapter imports
      `binding.ts` `fold_events` directly.
      NOT PROVEN: that emitted output is visually identical to today — the
      review packet is user evidence (Face Law).

- [x] IR-4 Round-trip parity MUST hold: for every `App` in
      `tests/ir/fixtures/*.json`, `toApp(renderState(app))` (where
      `renderState` is the runtime fold's projection to `State`) reconstructs an
      `App` equal to the input modulo version field. The converter is the bridge
      the two IRs lack today.
      Verify: `node tests/ir/round-trip.test.ts` — all fixtures green.
      NOT PROVEN: performance of the converter at thousand-node scale.

- [x] IR-5 Per-application Haxe projection MUST be produced by the canonical
      `Emit` walk. `ts/adapters/haxe/project.ts` replaces the counter-only
      `projectCounter` with `projectApp(app: App)` that runs the canonical
      `Emit.hx` (via the Haxe→JS build `bin/canvas.js` or a WASM-hosed
      `Emit`). Any `App` the running surface can fold, the Haxe workbench can
      now project — closing VISION-LOCK "per-application Haxe projection /
      NOT BUILT".
      Verify: `bash tests/haxe/project-app.sh` (builds a fixture `App`, runs
      `projectApp`, confirms the Haxe face parses it and the canvas renders ≥1
      box) — GREEN (Haxe 4.3.7, `Emit.project` yields a complete `index.html`
      with flex-column layout and CSS custom properties from the fixture's
      `NStack`/`NText`/`NButton`).
      NOT PROVEN: the face verdict — the user judges the rendered Haxe surface.

- [x] IR-6 The model loop (`ts/golem/index.ts` `propose`) MUST continue to emit
      flat `State` (its output contract is stable); the converter (IR-1) is
      applied to its output before it reaches the canonical emitter. No change
      to the model's prompt or provider contract.
      Verify: `node --experimental-strip-types --test
      tests/ir/golem/output-shape.test.ts` — `propose` output is still
      `State`-shaped; `toApp(propose(...))` succeeds on the golden prompts.
      GREEN (2/2 pass, deterministic tape — no live API).

## NOT PROVEN

- That routing adapters through `App` changes the face — it must not; visual
  regression is user-verdict (Face Law §9).
- That the canonical Haxe `Emit` walk covers every adapter feature — gaps are
  named refusals, and the `ir-optimization` follow-on (or `generation-quality`)
  closes them.
- Performance of `toApp` and `projectApp` at the scale of a large SaaS layout —
  `NEach`/virtualization is the `saas-reference` spec's concern.
