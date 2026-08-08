# Tasks: read — the time read (lanes 02–08 shape)

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
One lane = one module + one test file; `shell.ts` is the wiring lane's file
only. No task touches `verify.sh` (PM-01's file), `tasks/state.json`,
`tasks/session.log`, or another lane's files.

## 1. The proposal and the lanes

- [ ] 1.1 `proposal.md` ships: the strongest objection (the log records
      everything and nothing reads it back), the why (the honest feedback
      loop of VISION §5), what it refuses (no second history, no
      browser-only law, no fabricated numbers, no shared-file collisions),
      open questions with draft answers, and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/read/proposal.md && grep -q "read_second_history" openspec/changes/read/proposal.md && grep -q "rejection rate" openspec/changes/read/proposal.md'`
- [ ] 1.2 **Gate:** each lane spec below names its refusals and its
      round-trip gate clauses, so the lane can write a red-first test before
      any code lands.
  - Verify: `bash -lc 'for f in openspec/changes/read/specs/*/spec.md; do grep -q "round trip" "$f" || exit 1; done'`

## 2. read-timing — the gesture/timing read

- [ ] 2.1 `ts/workspace/test-read-timing.ts` exists and fails red against
      the missing module: it names the lane, imports `read-timing.ts`, and
      maps every round-trip clause in `specs/read-timing/spec.md` to an
      assertion (durations derived, determinism, stalls printed with
      numbers, unanalyzable refuses).
  - Verify: `bash -lc 'test -f ts/workspace/test-read-timing.ts && grep -q "read-timing" ts/workspace/test-read-timing.ts'`
- [ ] 2.2 `ts/workspace/read-timing.ts` ships the derivation: per-op event
      counts and durations from logged `t`s (deterministic, no query-time
      clock), stalls above the stated threshold printed with numbers, and
      the refusal `read_timing_unanalyzable` via the analysis seam.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-read-timing.ts`
- [ ] 2.3 **Gate:** the round trip holds — the same log prints identical
      numbers twice, stalls print with numbers or "no stalls" prints.
  - Verify: `bash -lc 'grep -q "read_timing_unanalyzable" ts/workspace/read-timing.ts && grep -q "median" ts/workspace/read-timing.ts'`

## 3. read-golem — the model proposal read

- [ ] 3.1 `ts/workspace/test-read-golem.ts` exists and fails red against the
      missing module: it names the lane, imports `read-golem.ts`, and maps
      every round-trip clause in `specs/read-golem/spec.md` to an assertion
      (outcomes derived, rate with raw counts, determinism, count mismatch
      refuses).
  - Verify: `bash -lc 'test -f ts/workspace/test-read-golem.ts && grep -q "read-golem" ts/workspace/test-read-golem.ts'`
- [ ] 3.2 `ts/workspace/read-golem.ts` ships the derivation: per-proposal
      outcomes (accepted / refused / pending) from the journaled golem ops,
      the rejection rate with raw counts, and the refusals
      `read_golem_unanalyzable` / `read_golem_count_mismatch`.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-read-golem.ts`
- [ ] 3.3 **Gate:** the round trip holds — the same log prints identical
      counts twice, the count agrees with the journaled golem ops.
  - Verify: `bash -lc 'grep -q "read_golem_count_mismatch" ts/workspace/read-golem.ts && grep -q "accepted" ts/workspace/read-golem.ts'`

## 4. The wiring lane (one agent, shell.ts)

- [x] 4.1 `shell.ts` mounts the two read docks: the timing read and the
      golem read, toggled from the toolbar control family, each importing
      the lane's module — nothing re-derived.
  - Verify: `node --experimental-strip-types --test ts/workspace/test-read-timing.ts && node --experimental-strip-types --test ts/workspace/test-read-golem.ts && pnpm check`
- [x] 4.2 **Gate:** the workspace gate stays green with the two reads
      mounted; the read's `NOT PROVEN` lines (browser feel, user verdicts)
      are printed, never implied green.
  - Verify: `bash -lc 'grep -q "read" ts/workspace/shell.ts && grep -q "read_timing_unanalyzable" ts/workspace/read-timing.ts'`
