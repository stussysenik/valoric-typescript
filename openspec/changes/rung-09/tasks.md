# Rung 09 — constraint-layout form, the spec lane

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
This lane is **spec-only** (MANIFEST lane 10): proposal + specs + tasks,
no code. The build is a later lane and must start from this frozen
contract. No task touches `verify.sh` (lane 26's file), `tasks/state.json`,
`tasks/session.log`, or another lane's files.

## 1. The proposal

- [x] 1.1 `proposal.md` ships: the ladder gate line quoted as the contract,
      the falsifiable claim, the closed constraint set (equal /
      proportional / min-max), what the rung refuses by name, the red-first
      gate, open questions with confidence, and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/rung-09/proposal.md && grep -q "rung09_constraint_kind" openspec/changes/rung-09/proposal.md && grep -q "equal, proportional, min/max" openspec/changes/rung-09/proposal.md'`

## 2. The spec (the contract the build lane must meet)

- [x] 2.1 `specs/roundtrip/spec.md` ships the round-trip contract: the
      constraint document (boxes + the closed set as ordinary integer
      fields), the cold solver (deterministic per projection, i64-only,
      never journals), the named refusal list, the round-trip gate
      clauses, and the emit clause (CSS derived from the solve, never a
      second layout definition).
  - Verify: `bash -lc 'test -f openspec/changes/rung-09/specs/roundtrip/spec.md && grep -q "rung09_layout_unsolvable" openspec/changes/rung-09/specs/roundtrip/spec.md && grep -q "deterministic" openspec/changes/rung-09/specs/roundtrip/spec.md'`
- [x] 2.2 The spec names every refusal the build lane must implement:
      `rung09_constraint_kind`, `rung09_solved_geometry`,
      `rung09_layout_unsolvable`, `rung09_physics`,
      `rung09_orphan_constraint`, `rung09_constraint_on_constraint`,
      `rung09_underdetermined`, `unregistered_source`.
  - Verify: `bash -lc 'test -f openspec/changes/rung-09/specs/roundtrip/spec.md && grep -q "rung09_physics" openspec/changes/rung-09/specs/roundtrip/spec.md && grep -q "rung09_orphan_constraint" openspec/changes/rung-09/specs/roundtrip/spec.md'`
- [x] 2.3 **Gate:** the spec's round-trip clauses are testable red-first
      against `ts/test-rung-09.ts` as the proposal names it — every clause
      maps to an assertion the build lane can write before code lands.
  - Verify: `bash -lc 'test -f openspec/changes/rung-09/specs/roundtrip/spec.md && grep -q "byte-neutral" openspec/changes/rung-09/specs/roundtrip/spec.md && grep -q "boots clean" openspec/changes/rung-09/specs/roundtrip/spec.md'`

## 3. The tasks for the build lane

- [x] 3.1 `tasks.md` names the build lane's slices in order: the constraint
      grammar gate (closed set, orphan/on-constraint refusals), the cold
      solver (deterministic per projection, three sizes, i64-only), the
      refusals (named, byte-neutral), the emit (CSS derived, no second
      layout), the round trip (red-first `ts/test-rung-09.ts`, reload
      byte-identical, T23 clean boot), the browser E2E, and the
      `leg.sh`/checkpoint hand-off to PM-01.
  - Verify: `bash -lc 'test -f openspec/changes/rung-09/tasks.md && grep -q "ts/test-rung-09.ts" openspec/changes/rung-09/tasks.md && grep -q "PM-01" openspec/changes/rung-09/tasks.md'`
- [x] 3.2 **Gate:** the build lane's first slice is a red-first repro test
      named in this file, and every slice names its own `Verify:` command —
      the contract is frozen here, the build starts from this file.
  - Verify: `bash -lc 'test -f openspec/changes/rung-09/tasks.md && grep -q "Verify:" openspec/changes/rung-09/tasks.md'`
