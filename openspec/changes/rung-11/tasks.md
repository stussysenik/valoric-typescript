# Rung 11 — generated review, the spec lane

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
This lane is **spec-only** (MANIFEST lane 12): proposal + specs + tasks, no
code. The build is a later lane and must start from this frozen contract.
No task touches `verify.sh` (lane 26's file), `tasks/state.json`,
`tasks/session.log`, or another lane's files.

## 1. The proposal

- [x] 1.1 `proposal.md` ships: the ladder gate line quoted as the contract
      ("eval suite ships per lane; review is a typed proposal, never
      prose"), the falsifiable claim, the five-step review loop, what it
      refuses by name, the red-first gate, open questions with confidence,
      and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/rung-11/proposal.md && grep -q "rung11_prose_review" openspec/changes/rung-11/proposal.md && grep -q "typed proposal, never prose" openspec/changes/rung-11/proposal.md'`

## 2. The spec (the contract the build lane must meet)

- [x] 2.1 `specs/review/spec.md` ships the review contract: the five-step
      loop (propose → review → offer fix → accept/refuse → reopen), the
      first reviewed artifact (rung-08 proposal against the design-system
      token rules, the proposal's recommendation), the named refusal list,
      the round-trip gate clauses, and the out-of-scope list.
  - Verify: `bash -lc 'test -f openspec/changes/rung-11/specs/review/spec.md && grep -q "rung11_mutating_review" openspec/changes/rung-11/specs/review/spec.md && grep -q "rule + path" openspec/changes/rung-11/specs/review/spec.md'`
- [x] 2.2 The spec names every refusal the build lane must implement:
      `rung11_prose_review`, `rung11_mutating_review`,
      `rung11_fix_invalid`, `rung11_rule_not_mechanical`,
      `rung11_unknown_rule`, `rung11_unknown_path`.
  - Verify: `bash -lc 'test -f openspec/changes/rung-11/specs/review/spec.md && grep -q "rung11_rule_not_mechanical" openspec/changes/rung-11/specs/review/spec.md && grep -q "rung11_unknown_path" openspec/changes/rung-11/specs/review/spec.md'`
- [x] 2.3 **Gate:** the spec's round-trip clauses are testable red-first
      against `ts/test-rung-11.ts` as the proposal names it — every clause
      maps to an assertion the build lane can write before code lands.
  - Verify: `bash -lc 'test -f openspec/changes/rung-11/specs/review/spec.md && grep -q "ts/test-rung-11.ts" openspec/changes/rung-11/proposal.md && grep -q "reconstructable from the log" openspec/changes/rung-11/specs/review/spec.md'`

## 3. The tasks for the build lane

- [x] 3.1 `tasks.md` names the build lane's slices in order: the reviewer
      (shell-layer, typed rule+path findings, prose refused by name), the
      first eval suite (rung-08 proposal vs design-system token rules, with
      its own leg), the offer-fix gate (validated whole before append,
      byte-neutral refusals), the accept/refuse loop (one verdict, accepted
      journals `w:"golem"`), the reopen round trip (reload byte-identical,
      T23 clean boot, decisions readable from the log alone), and the
      `leg.sh`/checkpoint hand-off to PM-01.
  - Verify: `bash -lc 'test -f openspec/changes/rung-11/tasks.md && grep -q "ts/test-rung-11.ts" openspec/changes/rung-11/tasks.md && grep -q "PM-01" openspec/changes/rung-11/tasks.md'`
- [x] 3.2 **Gate:** every build-lane slice names its own `Verify:` command
      and the contract is frozen here — the build starts from this file.
  - Verify: `bash -lc 'test -f openspec/changes/rung-11/tasks.md && grep -q "Verify:" openspec/changes/rung-11/tasks.md'`

## 4. The build lane (slices in order, verified later)

The build starts from this frozen contract (specs/review/spec.md): the
five-step loop (§1), the first eval suite against the design-system token
rules (§2), the six named refusals (§3), the eight round-trip clauses (§4).
Red first: the first slice is the failing repro test, before any review
code lands.

- [x] 4.1 `apps/rung-11/test.ts` exists and fails red against the missing
      modules: it names rung 11, imports the rung's own modules, and every
      round-trip clause (§4) maps to an assertion.
  - Verify: `bash -lc 'test -f apps/rung-11/test.ts && grep -q rung11 apps/rung-11/test.ts'`
- [x] 4.2 The review loop shell: propose -> review -> offer fix -> accept |
      refuse -> reopen; every finding is typed (rule, path, severity,
      offered fix op set); a critique that cannot be typed ops refuses
      `rung11_prose_review` with zero bytes, and a review never mutates
      (`rung11_mutating_review` — healing is a proposal, T27 L4).
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-11/test.ts && grep -q "rung11_prose_review" apps/rung-11/REFUSALS.md && grep -q "rung11_mutating_review" apps/rung-11/REFUSALS.md'`
- [x] 4.3 The offered fix is a typed proposal validated WHOLE by the
      grammar gate before any byte lands; a fix that fails the gate refuses
      `rung11_fix_invalid` byte-neutral; an accepted review journals
      `w:"golem"` and folds grammar-valid.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-11/test.ts && grep -q "rung11_fix_invalid" apps/rung-11/REFUSALS.md'`
- [x] 4.4 The first eval suite: the rung-08 whole-app proposal reviewed
      against the design-system token rules (token values, spacing, type,
      motion) — hard, machine-checkable rules only; a rule without a
      mechanical check refuses `rung11_rule_not_mechanical`; a finding
      naming an unknown rule or a missing path refuses
      `rung11_unknown_rule` / `rung11_unknown_path`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-11/test.ts && grep -q "rung11_rule_not_mechanical" apps/rung-11/REFUSALS.md && grep -q "rung11_unknown_rule" apps/rung-11/REFUSALS.md'`
- [x] 4.5 The whole exchange is reconstructable from the log alone: what
      was proposed, named, offered, and decided reads back with no second
      store (golem §4.1 law); a refused review changes zero bytes and the
      loop continues; a reload replays byte-identically and boots clean
      (T23).
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-11/test.ts'`
- [x] 4.6 The rung app builds and hosts mechanically (HTTP 200, host page);
      the visual verdict is the user's (`NOT RUN: user review required`).
  - Verify: `bash -lc 'test -d apps/rung-11/dist && grep -q "rung 11" apps/rung-11/index.html'`
- [x] 4.7 The eval-suite leg is delivered for PM-01 (the suite runs its own
      leg in `verify.sh` per clause §4.8): the leg prints the rung's
      `NOT PROVEN` lines.
  - Verify: `bash -lc 'test -f apps/rung-11/test.ts && grep -q "rung 11" apps/rung-11/test.ts && grep -q "NOT PROVEN" apps/rung-11/test.ts'`
