# Agent A slice 3 — corroboration + cumulative-gate drain record (2026-08-08 20:2x)

Session: deepseek-v4-flash, user brief "goal: fully working demo + IR + environment
that created value for users to be charged for; you're agent A". This slice is the
third agent-A pass of the dispatch; slices 1 (loop closure, 76963ed) and 2
(commercial gate, c45033f) and agent B (projections close, cbacf5f) already landed.

## What I found, in order

1. Tree gate-settled at start (probe exit 3 CLEAN) — but SEVEN verify.sh runners
   were already live (7:59PM-8:14PM wrappers), serialized on cargo locks. My own
   cumulative run timed out at 900s on lock contention; I killed my orphaned cargo
   tree (mine only, 51999 + children) and yielded the gate.
2. Wave closes verified on disk, all committed: read 10/10, projections 13/13
   (cbacf5f), rules 5/5 (8be5bc0), agentic-loop 15/15 (e25918e + 4d9e879 incl. the
   6.1 fold), edit 9.1 ticked by the user's e25918e, model-contract 7.1 ticked with
   the honest review doc (c45033f).
3. Independent corroboration (read-only, node-only, zero cargo): read-series
   suites 12/12 (test-read-timing 6/6 + test-read-golem 6/6).
4. Drain observation: the stampede drains one runner per ~25 min (33481 exited at
   the 26-minute mark; 6+ wrappers remained at fold). A single-runner cumulative
   re-measure is legal only after the last runner exits AND the tree probes CLEAN.

## Yields (per T38 §1.3 and the recorded conventions)

- Cumulative ./verify.sh re-measure — the user's act or a settled night rail; the
  last full green (03:30, 159 PASS/PROVED) is superseded by the rules/projections/
  read/edit/model-contract closes + PM-01 wiring, so the re-measure is the #1
  confirmed next unit (planning.mjs proposal, folded 4d9e879).
- tasks/SESSION.md — army's in-flight tracked dirty; the register's file.
- tasks/corpus/ — the journal lane's alone; the 20:0x record stands.
- The rollout lane's dash-vs-dashboard registry fix (20:3x finding) — their lane.
- state.json next[] refresh after the projections close — the register's fold.
- Untracked apps/media-factory/probe-*.test.ts — the media-factory lane's bytes.

## NOT PROVEN (unchanged, all user-gated)

User verdicts on :4173/:4184/:5175 (Face Law §9), the real-browser journey at
320/768/1440 with live counts, the live model leg, rung-04 FIRST PATIENT
(Wed-Aug-11 week), model-contract 7.1 price/provider cost/margin until a named
user completes AND repeats the event, cumulative gate on a settled tree.

## Session end

Committed per T45: this report + one tasks/session.log line. No product bytes
touched; no lane raced; the tree keeps the army's in-flight untracked bytes.
