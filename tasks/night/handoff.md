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

## T54 generative-showcase — GS-5 DONE (823de2f), GS-6 DONE (this session)

GS-5 journal verdict slot committed green (823de2f). `ts/showcase/journal.ts`
(journal + deterministic review packet, verdict is an input defaulting to
`pending`, never self-certified — Face Law §9), `tests/showcase/journal.test.ts`
(4/4 green), and the type seam `tasks/corpus/journal.d.mts` (sibling .d.mts
types the untyped .mjs corpus seam for an explicit .mjs import under
moduleResolution:bundler). verify.sh GS-5 leg wired.

GS-6 two-run comparison landed this session. `ts/showcase/compare-runs.ts`
+ `apps/showcase/compare-runs.sh` journal two runs against *different* briefs
(task-board + dashboard) and print acceptance per model, exit 0. Offline-
deterministic (VALORIC_MOCK=1 -> keyless showcase tape); the two model labels
are the per-model signal. Parametric `measureShowcaseReward(prompts)` +
`journalShowcaseGeneration({brief,model,prompts})`; second brief
`SHOWCASE_BRIEF_B` + `SHOWCASE_FROZEN_PROMPTS_B` (6 dashboard mock states,
verified passing the quality gate). `tests/showcase/compare-runs.test.ts`
(2/2 green). verify.sh GS-6 leg wired; spec GS-6 [x]. Both runs ACCEPTED
6/6 PASS, rejection_rate=0.0%.

**T55 code-editor — CE-2 DONE (this session).** `ts/editor/editor.ts` (editor
surface: a TS seam wired to the shared `CommandId` seam + canonical `App`
projection, NOT a standalone document — holds only text, re-parses on change,
commits parsed `App` through injected callback, shell owns the log). Placement
is TS (not Haxe): command seam + text form are both TS. `tests/editor/where.sh`
proves routing + App projection + no document engine (4/4 green, exit 0). verify.sh
CE-2 leg wired; spec CE-2 [x]. `pnpm check` green.
Pending: CE-3 (shared command seam — same-event test), CE-4 (parse diagnostics),
CE-5 (caret/selection/undo/redo/tokenization), CE-6 (editor↔canvas parity).
GS-2 (live Cerebras) rate-limited/poor overnight gate — parked.
