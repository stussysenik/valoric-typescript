# Spot session report — READ lanes 2+3 closed + op.rs P1 root fix (2026-08-08 15:5x)

Status: closed phases, multi-writer tree. The army (32 agents) is live in the
EDIT/PROJECTIONS/RULES lanes (test-edit-direct/inspector/undo, svelte/vue/
tokens importers, core/tests/expr.rs all written 15:0x-15:26). This session
closed two unowned, low-collision phases on the register's `next`:

## Phase 1 — READ series lanes 2 + 3 (openspec/changes/read, next[1])

**read-timing (lane 2):** `ts/workspace/read-timing.ts` + `test-read-timing.ts`
(6 tests) — the gesture/timing read. Per-op stats through the analysis seam
(op_stats: event_count, duration = last.t - first.t, name, is_gesture); stalls
from the seam's `inter_op_intervals` (the ONE analyzer law — my first pass
derived raw inter-event gaps and the median collapsed to 0 under the journal
law of one t per gesture; corrected to the seam's intervals, 3-stall RED then
green). STALL_MULTIPLE=5 printed with the median and threshold; "no stalls" is
a measured empty; the seam's guard maps to `read_timing_unanalyzable` by name
(swapped-seq log, zero bytes, refusal deterministic).

**read-golem (lane 3):** `ts/workspace/read-golem.ts` + `test-read-golem.ts`
(6 tests) — the model proposal read. Outcomes fold from the caller's proposal
records (accepted/refused/pending); accepted MUST equal the journaled golem
ops (coalesce + `events[op.from].w === 'golem'`) or `read_golem_count_mismatch`
refuses by name; seam refusal maps to `read_golem_unanalyzable`; the rate
always prints with its raw counts ("3 accepted / 2 refused / 5 total
(40.0%, 2/5)"); refusal rules printed.

Evidence: suites 12/12 twice; oxlint 0 + tsc 0 on my files; tasks.md Verify
gates 2.1/2.2/2.3 + 3.1/3.2/3.3 all exit 0. `pnpm check` stays RED tree-wide
on the army's in-flight files only (test-edit-* no-shadow/unused, svelte/vue
test-import type drift) — recorded, not fixed (three-writer lesson).

**Collision resolution:** a parallel spot session (15:0x, report
spot-read-series-collision-and-spec-wave-2026-08-08.md) implemented the same
lanes first with a `derive*` API; my 15:08-15:12 writes superseded them with
`readTiming`/`readGolem` — exactly the API shape that report blesses as "ONE
writer's bytes". Current bytes are mine (mtimes 15:09-15:12), internally
consistent, 12/12 green, every spec gate satisfied. No revert-war, per the
report's own lesson.

## Phase 2 — the parked op.rs P1 root fix (sweep-13 hostile fold, state.json parked)

`coalesce` set `Op.from/to` from the events' SEQ while `Analysis` indexes the
events SLICE by position (analysis.rs:35 `events[op.from as usize]`) — native
Analysis PANICKED index-OOB on unordered/dup-seq logs (seam sealed since
sweep-13; root fix parked ROUTED to the op lane). RED first:
`core/tests/hostile.rs` gained `native_analysis_is_safe_on_unordered_seq_logs`
(2-event logs with seqs [5,3] and [4,4]) — panicked "len is 2 but the index
is 5" exactly as parked. Fix: `coalesce` tracks slice positions
(`groups: Vec<(usize, Vec<&Event>)>`, `from/to = group_start..group_end`) —
in-bounds by construction; on canonical dense logs positions == seqs, so op
ids (hash includes from/to) and every wire byte are unchanged.

Evidence: hostile 15/15; cargo test --workspace 33/33 suites green (incl. the
army's expr.rs 12/12 and the text suite) with zero FAILED; clippy
--all-targets -D warnings exit 0. The wasm leg needs no rebuild by me: the
change is byte-neutral on canonical logs, and the launcher rebuilds pkg/pkg-web
from source continuously. `last` binding removed (clippy hygiene).

## Yields

- READ lane 4 (shell.ts wiring docks) — shell.ts is the workspace lane's live
  file (mtime 14:52) and the wiring lane's alone; tasks 4.1/4.2 untouched.
- verify.sh, tasks/state.json, other lanes' files — PM-01/register acts.
- The army's EDIT/PROJECTIONS/RULES files — their lanes, their reds.

## NOT PROVEN

- Cumulative ./verify.sh on a settled tree (army live all session; last
  registered close: 03:30 night, exit 0).
- The read panels' browser feel and the user's verdict on what the read shows
  (Face Law, user's act).
- wasm leg of the op.rs fix re-measured by me (byte-neutral by construction;
  launcher rebuilds continuously — the user's or PM-01's re-run closes it).
- User verdicts, rung-04 patient, desktop E2E, margin — unchanged.

Not committed — the commit is the user's act (T38 §1.3: multi-lane churn in
the settled window).
