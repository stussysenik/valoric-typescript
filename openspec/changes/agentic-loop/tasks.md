# Tasks: agentic-loop — the RL + dogfooding closing step

Gate rule: a task closes only when its `Verify:` command exits 0. Red
first. One lane = one module + one test file in `tasks/`; the corpus
directory is the journal lane's alone. No task touches `verify.sh`
(PM-01's file), `tasks/state.json`, `tasks/session.log`, or another
lane's files. Batch 1 (journaling + delta) precedes batch 2 (rollout +
planning).

## 1. The proposal and the lanes

- [ ] 1.1 `proposal.md` ships: the strongest objection (the flywheel in
      GENERATIVE-LOOP.md is not built — zero corpus outcomes, reveals
      land as prose), the why (Sutton's Bitter Lesson + Fei-Fei Li's
      interaction over static data), what it refuses (no gradient RL, no
      LLM judging LLMs, no prose-only learnings, no automatic promotion),
      open questions with draft answers, and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/agentic-loop/proposal.md && grep -q "loop_unmechanized" openspec/changes/agentic-loop/proposal.md && grep -q "userVerdict" openspec/changes/agentic-loop/proposal.md && grep -q "NOT PROVEN" openspec/changes/agentic-loop/proposal.md'`
- [ ] 1.2 **Gate:** each lane spec below names its refusals and its
      round-trip gate clauses, so the lane can write a red-first test
      before any code lands.
  - Verify: `bash -lc 'for f in openspec/changes/agentic-loop/specs/*/spec.md; do grep -q "round trip" "$f" || exit 1; grep -q "Refusal" "$f" || exit 1; done'`

## 2. corpus-journal — one record per generation and per reveal (batch 1)

- [x] 2.1 `tasks/corpus/test-journal.mjs` exists and fails red against
      the missing module: it names the lane, imports `journal.mjs`, and
      maps every round-trip clause in
      `specs/corpus-journal/spec.md` to an assertion (kind fields,
      mechanism-or-refusal, byte determinism, counts agree).
  - Verify: `bash -lc 'test -f tasks/corpus/test-journal.mjs && grep -q "corpus-journal" tasks/corpus/test-journal.mjs && grep -q "journal.mjs" tasks/corpus/test-journal.mjs'`
- [x] 2.2 `tasks/corpus/journal.mjs` ships the journal: one deterministic
      record per generation (`gateResult`, named refusals, `userVerdict`
      with `pending` default, counts, model, archetype) and per reveal
      (claim + `mechanism`), the refusals `loop_unmechanized` /
      `loop_unknown_kind` / `loop_unreadable`, and idempotent append.
  - Verify: `node --test tasks/corpus/test-journal.mjs`
- [x] 2.3 **Gate:** the round trip holds — every record parses back to
      identical bytes and the counts agree; a reveal with no mechanism
      refuses with zero bytes.
  - Verify: `bash -lc 'grep -q "loop_unmechanized" tasks/corpus/journal.mjs && grep -q "userVerdict" tasks/corpus/journal.mjs'`

## 3. lessons-delta — the policy update (batch 1)

- [x] 3.1 `tasks/test-lessons.mjs` exists and fails red against the
      missing module: it names the lane, imports `lessons.mjs`, and maps
      every round-trip clause in `specs/lessons-delta/spec.md` to an
      assertion (ranked classes with raw counts, pending verdicts named,
      lesson-cites-diff-or-refuses, determinism).
  - Verify: `bash -lc 'test -f tasks/test-lessons.mjs && grep -q "lessons-delta" tasks/test-lessons.mjs && grep -q "lessons.mjs" tasks/test-lessons.mjs'`
- [x] 3.2 `tasks/lessons.mjs` ships the fold: refusal classes ranked by
      frequency with raw counts, acceptance trend per archetype and per
      model, pending verdicts named and counted, each reveal routed to
      its mechanism, and the refusal `loop_unevidenced` for a lesson
      citing no requirement and no gate.
  - Verify: `node --test tasks/test-lessons.mjs`
- [x] 3.3 **Gate:** the round trip holds — the same corpus prints the
      same delta twice; an uncited lesson refuses with zero bytes.
  - Verify: `bash -lc 'grep -q "loop_unevidenced" tasks/lessons.mjs && grep -q "accepted" tasks/lessons.mjs'`

## 4. dogfood-rollout — emit → fold → gates → measure → observe (batch 2)

- [x] 4.1 `tasks/test-rollout.mjs` exists and fails red against the
      missing module: it names the lane, imports `rollout.mjs`, and maps
      every round-trip clause in `specs/dogfood-rollout/spec.md` to an
      assertion (one observation per rollout, ungated refuses, measured
      numbers print, determinism).
  - Verify: `bash -lc 'test -f tasks/test-rollout.mjs && grep -q "dogfood-rollout" tasks/test-rollout.mjs && grep -q "rollout.mjs" tasks/test-rollout.mjs'`
- [x] 4.2 `tasks/rollout.mjs` ships the pass: emit a candidate from a
      brief via the template registry, fold it, run the full gate set,
      measure (events, ops, emitted bytes, fold ms, solves at
      320/768/1440), and journal one observation per rollout — with the
      refusals `rollout_ungated` / `rollout_unmeasured` /
      `rollout_invented_measurement`.
  - Verify: `node --test tasks/test-rollout.mjs`
- [x] 4.3 **Gate:** the round trip holds — the same rollout on the same
      tree prints identical numbers twice; an observation without a
      completed gate run refuses with zero bytes.
  - Verify: `bash -lc 'grep -q "rollout_ungated" tasks/rollout.mjs && grep -q "320" tasks/rollout.mjs'`

## 5. planning-policy — evidence-driven next[] (batch 2)

- [x] 5.1 `tasks/test-planning.mjs` exists and fails red against the
      missing module: it names the lane, imports `planning.mjs`, and maps
      every round-trip clause in `specs/planning-policy/spec.md` to an
      assertion (derived ordering, every entry cited, reproducible,
      never mutates the register).
  - Verify: `bash -lc 'test -f tasks/test-planning.mjs && grep -q "planning-policy" tasks/test-planning.mjs && grep -q "planning.mjs" tasks/test-planning.mjs'`
- [x] 5.2 `tasks/planning.mjs` ships the proposal: the `next[]` ordering
      derived from the lessons delta (refusal frequency first, NOT
      PROVEN chain-blockers second, worst gate trend third), every entry
      citing its corpus evidence, the refusals `planning_uncited` /
      `planning_untasted` / `planning_mutation`, and the proposal printed
      as `proposed`.
  - Verify: `node --test tasks/test-planning.mjs`
- [x] 5.3 **Gate:** the round trip holds — the same corpus prints the
      same ordering twice and `tasks/state.json` is byte-unchanged; an
      uncited entry refuses with zero bytes.
  - Verify: `bash -lc 'grep -q "planning_uncited" tasks/planning.mjs && grep -q "proposed" tasks/planning.mjs'`

## 6. The fold (the durable register's act, after user confirmation)

- [ ] 6.1 The user-confirmed ordering is folded into `tasks/state.json`
      `next[]` by the durable register (lane 10), and the delta's
      citation names the diff. Until then the ordering is a proposal.
  - Verify: `test -f tasks/state.json && grep -q "agentic-loop" tasks/state.json` — the fold itself is the user's act (law §9); this command proves the record landed, never that the user confirmed
