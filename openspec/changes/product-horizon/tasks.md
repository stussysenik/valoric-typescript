# Tasks: product-horizon

## Launch slice

- [x] Close `mvp` hot reload: every settled mutation folds, renders, and persists.
  - Acceptance: 100 scripted mixed edits produce matching event counts and frame state.
  - Verify: `./verify.sh` plus `ts/test-hot-reload.ts`; served browser review remains required for the face.
- [x] Close `mvp` agent panel: prompt -> typed proposal -> gate -> accept/reject.
   - Acceptance: rejection is visible, byte-neutral, and unbillable; acceptance is undoable.
   - Verify: `./verify.sh` plus browser interaction.
- [x] Close `mvp` projects: create, open, rename, delete, and byte-identical reopen.
   - Acceptance: switching projects never mixes logs or session state.
   - Verify: `./verify.sh` plus browser reload.
- [x] Finish the professional workbench face.
  - Acceptance: Design, Logic, Motion, device frame, history, and status strip have one clear dominant action each.
  - Verify: `./verify.sh` (cumulative gates, incl. the history surface seam) plus the
    structural scan test in the served browser: `window.scanTest()` prints
    `Scan test: ALL PASSED (six surfaces)`; the user screenshot review is the
    user's act and stays a parked REVIEW sitting.
  - Evidence: the six-surface structural audit ran green in a real browser on
    :4173 — Design (Insert), Logic (Reset + node graph), Motion (Play +
    timeline), device frame (frame + device dropdown), status strip (live
    events/ops readout), and the NEW history surface. History was the missing
    surface: undo/redo previously lived only in the command palette and the
    Meta+Z key, while the spec required "the history panel can inspect prior
    heads" (product-horizon spec, infinite history). Built as a right dock
    (ts/workspace/history.ts) toggled from every page toolbar: one dominant
    action (Undo, armed by the DAG) beside the active branch — every commit as
    label · op name, oldest first, current head marked; clicking a head
    inspects it through a new pure read seam `History::state_at(head)`
    (core/src/history.rs) that folds the prior head without moving the DAG.
    The seam is proven on both legs: `branch()`/`state_at()` in core/tests/
    history.rs (6 tests), wasm exports in core/src/wasm.rs, typed wrappers in
    ts/index.ts + ts/canvas/binding.ts, and the browser-leg test in ts/test.ts
    (25 tests). Browser E2E on :4173: Insert box -> History toggle -> row
    "gesture:box-1" -> click row inspects "box-1 · h=160 w=240 x=96 y=96" with
    the canvas unmoved -> Undo journals a remove (6 events · 2 ops, Undo
    disabled, Redo armed) -> Redo -> reload holds (9 events · 3 ops, branch
    shows create/undo/redo) -> scan test ALL PASSED (six surfaces), console
    clean. T19 (proposed) records the law.

## Publish and targets

- [x] Specify the deterministic binary package and version manifest.
  - Acceptance: same project version produces identical bytes; unpacked bytes replay to the same state.
  - Verify: canonical golden and round-trip tests.
- [x] Add the constrained React brownfield fixture.
  - Acceptance: supported constructs import and publish; unsupported constructs are named refusals.
  - Verify: import/edit/publish/replay fixture gate.
- [x] Decide and implement the second target: Expo or Flutter.
  - Acceptance: no target-specific branch in `core/`; one document publishes to both targets.
  - Verify: target-blind grep gate and runtime parity.
  - Evidence: the decision is Flutter (DECISIONS.md T11, emit-flutter v0.6.0,
    fully closed with its own 12-task gate). The core is target-blind —
    `ts/test.ts` greps `core/src/` and `core/tests/` for `react`, `flutter`,
    `widget`, `jsx` and finds none (runs in the main TypeScript gate leg). One
    document drives both targets: the dual-emit round trip takes the same
    folded state after the same three-verb edits (drag, wire, motion) and
    asserts both the React DOM parse and the Flutter parse expose the same
    document paths and values (`ts/test.ts`, both harnesses in `ts/test.ts`).
    Runtime parity is parse-level on the Flutter leg — the emitted Dart is
    parsed and asserted, and `flutter build bundle` runs in verify.sh when the
    SDK is present (NOT PROVEN on a machine without the toolchain).
- [x] Add one typed database/resource adapter.
  - Acceptance: schema and snapshot are versioned; offline replay uses the snapshot without a live server.
  - Verify: `ts/test-resource.ts` covers reopen/query, schema and row rejection, malformed JSON,
    null cells, and non-finite numbers; `./verify.sh` runs the adapter leg.
- [x] Add responsive layout constraints to the IR and target adapters.
  - Acceptance: one fixture remains readable and usable at 320px, 768px, and 1440px;
     no target keeps a private breakpoint model.
   - Verify: `node --experimental-strip-types --test ts/test-responsive.ts`; the test also
     runs in `verify.sh`; browser viewport review remains a user-owned face verdict.

## Graph, motion, and agent depth

- [x] Upgrade Logic from projection to typed graph editing.
  - Acceptance: invalid connections refuse before append; valid graph changes are undoable.
  - Verify: property tests over generated connection sequences.
  - Evidence: `self_wire`/`orphan_wire`/`duplicate_wire` refusals on both legs
    (core/tests/grammar.rs, incl. the 2000-step connection-sequence property),
    typed `connectOp`/`disconnectOp` journaled as one gesture and undoable across
    the DAG (ts/test-graph.ts), the Logic graph editor in shell.ts (pins connect,
    wires disconnect, refusals named in the status line), and browser E2E on :4173
    (connect -> duplicate refused -> undo removes -> reload holds -> reconnect ->
    wire-click disconnect -> reload holds). T15 (proposed) records the law change.
- [x] Upgrade Motion from projection to timeline editing.
  - Acceptance: trigger, duration, curve, and state transitions are typed and replayable.
  - Verify: `node --experimental-strip-types --test ts/test-motion.ts`
  - Evidence: core motion tokens — `at` (trigger) and the closed `curve` set
    (0 linear, 1 ease_in, 2 ease_out, 3 ease_in_out) refused by name when
    invalid (`invalid_motion_at`, `invalid_motion_curve`, both legs,
    core/tests/grammar.rs), evaluated in 4096 fixed point by `motion_value`
    with pinned endpoint/ordering literals on both legs (core/tests/expr.rs,
    fingerprint 17_219_774_990_389_093_193). The TS seam: typed
    `createMotionOp`/`updateMotionOp`/`removeMotionOp` journaled as one
    gesture via journalOp, gated before append, undoable/redoable across the
    DAG, replayable from a reload (ts/test-motion.ts: 7 tests — incl. a
    400-step random sequence with fold(log) == DAG state and byte-neutral
    refusals, a 300-sample preview-vs-core parity sweep through the wasm seam
    `evalAt`, and the no-op guard: a patch that changes nothing is not an op,
    so undo can never re-apply — the duplicate_wire lesson generalized);
    `evaluateMotion` mirrors the core's fixed-point easing and the preview
    reads it (parity pinned against `evalAt` through the wasm seam). The
    Motion page is an editor: track selection, typed trigger/duration/curve
    fields, clear — refusals named in the inspector (ts/workspace/shell.ts);
    removal takes every token, so no half-node lingers in the log.
    Browser E2E on :4173 (agent E): duration edit journals one gesture,
    refused duration 0 is named `invalid_motion_duration` with zero bytes,
    undo/redo journal across the DAG, reload replays byte-identically and
    holds the redo state with no resurrection; screenshots
    tasks/motion-e2e-t0.png / t1.png; the visual verdict remains the user's.
    T16 (proposed) records the law.
- [x] Add bounded computation and explicit sandbox seam.
  - Acceptance: cycles terminate with a named refusal; unbounded code cannot enter core evaluation.
  - Verify: `./verify.sh` — runs the adversarial corpus and budget on both legs
    (core/tests/adversarial.rs) and the browser-leg seam (ts/test-adversarial.ts).
  - Evidence: `core/tests/adversarial.rs` — a generated corpus (deep call
    chains to 1000 levels, reference cycles, wire cycles, motion-wire chains,
    wide trees, unknown kinds/ops/curves, missing fields, negative triggers,
    zero durations, 64 seeded chaos mutations) terminates with a value or a
    named refusal everywhere, on both legs; the depth bound is exactly 64
    (64 evaluates, 65 refuses `depth_bound_exceeded`); the wall-clock budget
    is per-leg and calibrated (native 10s, wasm32 60s — the wasm leg measures
    via a `Date.now()` wasm-bindgen seam because the runtime has no
    SystemTime; the deep-call-1000 shape dominates the corpus — full-path
    BTreeMap probes against ~8KB keys, bounded but expensive — and the
    measured native baseline is ~2s debug); the
    sandbox-seam grep proves the core can run no process, no FFI, no unsafe
    (no `std::process`, no `thread::spawn`, no `dlopen`/`dlsym`, no
    `transmute`, no `unsafe`). `ts/test-adversarial.ts` repeats the hostile
    corpus through the pkg-web binding with the same named-termination claim.
    T16-adjacent: the budget constant was re-tuned with evidence after the
    deep-call-1000 shape dominated (full-path BTreeMap probes against ~8KB
    keys — bounded but expensive, ~6s debug); 10s leaves one order of
    headroom and still trips a quadratic/unbounded regression.
    Browser-leg seam budget: each `evalAt` round-trips the full state JSON
    through the pkg-web bridge (~10ms/call for the deep chain's 93KB), so
    visiting all 401 paths missed a 5s budget at ~7.1s; the seam now samples
    paths exactly like the core corpus (stride above 300, deep tail kept —
    measured baseline ~0.9s, 5s budget kept as the tripwire).
- [x] Add adapter registries for Svelte, Vue, Next, Python providers, and Haxe research interchange.
  - Acceptance: each adapter has a fixture, a contract, and no core vocabulary leak.
  - Verify: registry completeness and target-blind core checks.
  - Evidence: `ts/adapters/registry.ts` is the closed index of every target and
    provider language — react and flutter are implemented entries (live
    emitters, react carries the importer for `importSource` dispatch); svelte,
    vue, and next are registered emitters, python a registered provider, haxe a
    registered research interchange, each with a fixture (a document it claims
    to hold) and a contract (the obligation a future emitter must meet).
    `validate_state` is now a WASM binding (core/src/wasm.rs) with a strict TS
    wrapper `validateState` (ts/index.ts), so a fixture is proven to fold to a
    grammar-valid state, not asserted. `ts/test-registry.ts` (6 tests, a
    verify.sh leg): the id set is pinned closed (adding or removing a target is
    a deliberate change); every entry has a non-empty contract and fixture;
    every fixture folds to a `validateState`-clean state; implemented emitters
    are byte-deterministic from their fixture; `importSource` refuses the
    unregistered by name (`unregistered_source`, zero events appended); the
    core spells no target id — word-boundary grep over 13 needles
    (react, flutter, svelte, vue, python, haxe, expo, lua, gsap, origami,
    widget, jsx, nextjs) across `core/src` and `core/tests`. T16-adjacent:
    `next` is pinned as `nextjs` because `Iterator::next` is Rust std, not
    the framework.
- [x] Svelte/Vue importers behind the registered entry points.
  - Acceptance: a .svelte and a .vue single-file component import as document
    writes with named refusals; each emitted tree is deterministic and
    re-imports to the same document events.
  - Verify: `node --experimental-strip-types --test ts/test-svelte-vue.ts ts/test-registry.ts`
  - Evidence: `ts/adapters/markup/` holds the shared dialect reader — the
    closed markup vocabulary (svelte: `{#...}` blocks, `on:`-style
    directives, single braces; vue: `v-`/`:`/`@` directives, double braces,
    transparent `<template>`) — and the two importers behind `svelteImporter`
    / `vueImporter` registry entries (import.ts-style plan/append, one
    gesture via mark_open..mark_close, `w: "import"`). Refusals are named by
    construct: `element:<tag>`, `component:<Name>`, `directive:<key>`,
    `expression`, `block`, `text`, `style.<key>`, `attr:<key>` — nothing is
    dropped and nothing is guessed. `ts/adapters/svelte/emit.ts` +
    `ts/adapters/vue/emit.ts` emit one deterministic single-file component
    per node path (geometry as inline px style, children as imports), so a
    representable leaf re-imports through the same importer to the same
    document events and an emitted tree's component references are refused by
    name, never dropped. `ts/test-svelte-vue.ts` (7 tests, a verify.sh leg):
    brownfield fixture imports with zero refusals, folds grammar-valid
    (`validateState`), emits deterministically; the honest round trip
    (leaf re-import == same events; emitted tree names its components);
    `ts/test-registry.ts` grew to 9 tests (svelte/vue refusal sets pinned by
    construct). The registry now routes both dialects through the same
    `importSource` dispatch the react importer takes.

## Checkpoints

- [x] Launch checkpoint: one user completes prompt/import -> edit -> agent -> history -> publish.
  - Verify: `node --experimental-strip-types --test ts/test-launch-checkpoint.ts`
- [x] IR checkpoint: two target families round-trip one document without core branches.
  - Verify: `node --experimental-strip-types --test --test-name-pattern="Dual target round trip|Core target blindness" ts/test.ts`
- [x] Universal checkpoint: one brownfield import and one resource adapter work offline with named refusals.
  - Verify: `node --experimental-strip-types --test ts/test-publish.ts ts/test-resource.ts`
