# Rung 12 — game lane, Haxe emit, the spec lane

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
This lane is **spec-only** (MANIFEST lane 13): proposal + specs + tasks, no
code. The build is a later lane and must start from this frozen contract.
No task touches `verify.sh` (lane 26's file), `tasks/state.json`,
`tasks/session.log`, or another lane's files.

## 1. The proposal

- [x] 1.1 `proposal.md` ships: the ladder gate line quoted as the contract
      ("emitted game runs; events drive state; refusal list named (T24
      contract)"), the falsifiable claim, what it refuses by name, the
      red-first gate, open questions with confidence (OpenFL on HTML5 vs
      Lua; input journals; one clock law), and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/rung-12/proposal.md && grep -q "game_only_kind" openspec/changes/rung-12/proposal.md && grep -q "emitted game runs" openspec/changes/rung-12/proposal.md'`

## 2. The spec (the contract the build lane must meet)

- [x] 2.1 `specs/game/spec.md` ships the game contract: the game document
      (boxes/exprs/clock/motion tokens only — no game node kinds), the Haxe
      emit (deterministic, target-blind, no import), the running game (input
      journals through the standard writer, replay reproduces state; OpenFL
      on HTML5 proves "runs", Lua named NOT BUILT), the named refusal list,
      the round-trip gate clauses, and the out-of-scope list.
  - Verify: `bash -lc 'test -f openspec/changes/rung-12/specs/game/spec.md && grep -q "rung12_physics" openspec/changes/rung-12/specs/game/spec.md && grep -q "target-blind" openspec/changes/rung-12/specs/game/spec.md'`
- [x] 2.2 The spec names every refusal the build lane must implement:
      `game_only_kind`, `rung12_physics`, `rung12_haxe_import`,
      `rung12_schema_edit`, `rung12_second_model`,
      `unregistered_source`.
  - Verify: `bash -lc 'test -f openspec/changes/rung-12/specs/game/spec.md && grep -q "rung12_haxe_import" openspec/changes/rung-12/specs/game/spec.md && grep -q "rung12_second_model" openspec/changes/rung-12/specs/game/spec.md'`
- [x] 2.3 **Gate:** the spec's round-trip clauses are testable red-first
      against `ts/test-rung-12.ts` as the proposal names it — every clause
      maps to an assertion the build lane can write before code lands, and
      the out-of-scope list is named (Unreal, Haxe import, physics,
      schema extensions).
  - Verify: `bash -lc 'test -f openspec/changes/rung-12/specs/game/spec.md && grep -q "ts/test-rung-12.ts" openspec/changes/rung-12/proposal.md && grep -q "NOT BUILT" openspec/changes/rung-12/specs/game/spec.md'`

## 3. The tasks for the build lane

- [x] 3.1 `tasks.md` names the build lane's slices in order: the game scene
      document (folds grammar-valid, no game node kinds), the Haxe emitter
      (deterministic, target-blind, absence grep), the running game (input
      journals through the standard writer, replay reproduces state; OpenFL
      on HTML5, Lua NOT BUILT), the refusal list, the round trip
      (red-first `ts/test-rung-12.ts`, reload byte-identical, T23 clean
      boot), the browser E2E, and the `leg.sh`/checkpoint hand-off to
      PM-01.
  - Verify: `bash -lc 'test -f openspec/changes/rung-12/tasks.md && grep -q "ts/test-rung-12.ts" openspec/changes/rung-12/tasks.md && grep -q "PM-01" openspec/changes/rung-12/tasks.md'`
- [x] 3.2 **Gate:** every build-lane slice names its own `Verify:` command
      and the contract is frozen here — the build starts from this file,
      and the game-lane `NOT BUILT` line in `DOCS/VISION-A4.md` is struck
      with the gate, never with a sentence.
  - Verify: `bash -lc 'test -f openspec/changes/rung-12/tasks.md && grep -q "Verify:" openspec/changes/rung-12/tasks.md'`

## 4. The build lane (slices in order, verified later)

The build starts from this frozen contract (specs/game/spec.md): the game
scene document (§1), the Haxe emit (§2), the running game (§3), the six
named refusals (§4), the six round-trip clauses (§5). Red first: the first
slice is the failing repro test, before any game code lands.

- [x] 4.1 `apps/rung-12/test.ts` exists and fails red against the missing
      modules: it names rung 12, imports the rung's own modules, and every
      round-trip clause (§5) maps to an assertion.
  - Verify: `bash -lc 'test -f apps/rung-12/test.ts && grep -q rung12 apps/rung-12/test.ts'`
- [x] 4.2 The game scene document: the rung document builds to one root
      (`rung12`) and a small scene over existing constructs (boxes, exprs,
      the `expr/clock` node, the closed easing motion set) as ordinary
      document data — one gesture, mark_open..mark_close; a node kind only
      a game needs refuses `game_only_kind`; physics in the document
      refuses `rung12_physics`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-12/test.ts && grep -q "game_only_kind" apps/rung-12/REFUSALS.md && grep -q "rung12_physics" apps/rung-12/REFUSALS.md'`
- [x] 4.3 The Haxe emit: a deterministic TS-side adapter beside react and
      flutter (identical state -> identical bytes, twice); Haxe source
      import refuses `rung12_haxe_import` (the sibling repo is read-only,
      T2); the target-blindness absence grep holds — no word-bounded
      haxe/lua/openfl in `core/src` or `core/tests`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-12/test.ts && grep -q "rung12_haxe_import" apps/rung-12/REFUSALS.md && ! grep -rniE "\b(haxe|lua|openfl)\b" core/src core/tests'`
- [x] 4.4 The running game: the emitted game (OpenFL on HTML5, the same
      evidence path as rungs 01-08) journals input through the standard
      writer, so undo and replay hold inside the game, and replaying the
      log reproduces the same folded state; an emitted game holding a
      second document model refuses `rung12_second_model`; a game that
      must add a node kind refuses `rung12_schema_edit`; the Haxe -> Lua
      target is named `NOT BUILT`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-12/test.ts && grep -q "rung12_second_model" apps/rung-12/REFUSALS.md && grep -q "NOT BUILT" apps/rung-12/REFUSALS.md'`
- [x] 4.5 The rung app builds and hosts mechanically (HTTP 200, host page);
      the visual and running-game verdicts are the user's (`NOT RUN: user
      review required`).
  - Verify: `bash -lc 'test -d apps/rung-12/dist && grep -q "rung 12" apps/rung-12/index.html'`
- [x] 4.6 The rung leg is delivered for PM-01: the test file prints the
      rung's `NOT PROVEN` lines (the running game's visual verdict, the
      Haxe -> Lua target) and names what the gate did not prove; the
      reload-boots-clean clause (T23) holds.
  - Verify: `bash -lc 'test -f apps/rung-12/test.ts && grep -q "rung 12" apps/rung-12/test.ts && grep -q "NOT PROVEN" apps/rung-12/test.ts'`
