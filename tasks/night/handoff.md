# Night handoff — spot folds 2026-08-08 (15:1x-15:5x), updated 15:5x

## What was done in this window

**The 14:5x spec wave (edit/read/projections/rules) went live.** The army
(multiple "take a spot" sessions, 30+ procs) is implementing the series:
EDIT lanes 2/3/4/7/8 closed per the 15:40 register fold (15/15, their claim;
their own pnpm-check lint reds were mid-flight — PM-01 holds tree-wide lint),
PROJECTIONS importers (svelte/vue/tokens) in flight, RULES expr.rs landed in
core (12/12). shell.ts is the workspace lane's live file — the READ lane 4
wiring stays unowned until that lane settles.

**Spot phase 1 (this session): READ lanes 2+3 closed.**
`ts/workspace/read-timing.ts` + `test-read-timing.ts` (6 tests): per-op
event counts/durations through the analysis seam; stalls from the seam's
inter-op intervals (median, STALL_MULTIPLE=5, threshold printed; "no stalls"
a measured empty); `read_timing_unanalyzable` by name. `ts/workspace/
read-golem.ts` + `test-read-golem.ts` (6 tests): accepted/refused/pending
fold from proposal records; accepted MUST equal journaled golem ops
(`read_golem_count_mismatch` otherwise); rate with raw counts; seam guard →
`read_golem_unanalyzable`. Tasks 2.1-2.3 + 3.1-3.3 Verify gates all exit 0;
12/12 twice; oxlint 0 + tsc 0 on the files. A parallel 15:0x session's
`derive*` versions were superseded by these bytes (their own report blesses
the standing API as ONE writer's bytes — no revert-war).

**Spot phase 2 (this session): the parked op.rs P1 root fix landed.**
`coalesce` now sets Op.from/to to SLICE POSITIONS (in-bounds by construction)
instead of the events' SEQ — native `Analysis` no longer panics
index-OOB on unordered/dup-seq logs (the sweep-13 hostile NOT PROVEN).
Red-first: `core/tests/hostile.rs` gained
`native_analysis_is_safe_on_unordered_seq_logs` (panicked "len is 2 but the
index is 5" before the fix). Evidence: hostile 15/15, cargo test --workspace
33/33 green, clippy --all-targets -D warnings exit 0. Byte-neutral on
canonical logs (positions == dense seqs), so op hashes and wire bytes are
unchanged.

## Next action (the register's list stands; the register is live-folding)

1. `next[0]` — EDIT wave: army in flight; PM-01 wires verify.sh legs on a
   settled tree.
2. `next[1]` — READ series: lanes 2+3 CLOSED (this session); lane 4 (shell.ts
   docks) is the wiring lane's act on a settled shell.
3. `next[2]/[3]` — PROJECTIONS/RULES: army in flight.
4. Cumulative ./verify.sh re-measure on any future settled tree (army live
   all session; last registered close: 03:30 night, exit 0).

## NOT PROVEN (unchanged)

User verdicts, rung-04 patient, desktop E2E resume, the read panels' browser
feel, real-browser hot-reload measure, wasm-leg re-measure of the op fix
(byte-neutral by construction; launcher rebuilds continuously), margin.
Nothing committed in this window — the commit is the user's act (T38 §1.3:
multi-lane churn in the settled window; the register reconciles).
