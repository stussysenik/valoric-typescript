# Agent A — delta fold + demo verification — 2026-08-08 20:0x

Lane: read-only verification + corpus delta fold (Agent A, artisan session).
Tree state during slice: LIVE_WRITER (army closing agentic-loop + model-contract 7.1).
No writes to army-held paths. This report is the only write.

## 1. Corpus delta (mechanized fold, tasks/lessons.mjs)

- Records since last delta: **12 (all)** — corpus is being actively written by the
  journal lane (latest records 20:00, 20:03; do NOT journal into tasks/corpus/ now).
- Refusal classes: none.
- Pending verdicts (7): dogfood-001..007 — acceptance 0/refused 0/pending per archetype.
- Acceptance per model: deepseek-v4-flash 9 pending.
- Reveals per mechanism: brief 1, gate 2. Lessons 0, defects 0.

## 2. Proposed ordering (tasks/planning.mjs — printed, NOT folded)

1. cumulative ./verify.sh re-measure on a settled tree — NOT PROVEN, last 159 PASS 03:30 [spec-requirement]
2. user verdicts on the served faces (:5175, :4184, rungs) — NOT PROVEN, Face Law §9 [spec-requirement]
3. rung-04 FIRST PATIENT named — NOT PROVEN, user-gated [spec-requirement]
4. desktop multi-session E2E (lane 16) — NOT PROVEN [spec-requirement]
5. model-contract 7.1 commercial experiment (price + margin) — NOT PROVEN [spec-requirement]
6. real-browser hot-reload measure 320/768/1440 — NOT PROVEN, live event counts [spec-requirement]
7. dock gate trend — acceptance dock pending 2 [gate]

The fold is the user's act (6.1); the register folds this only after user confirmation.

## 3. Demo verification (mechanical)

- :4184 launch demo — HTTP 200; served wasm SHA `48928da862171eb7` matches
  `apps/launch-demo/dist/valoric_core_bg.wasm` exactly; bundle carries the
  checkpoint probes (data-state-at / runCheckpoint, 4 hits).
- :5175 face — HTTP 200.
- Workspace mechanical half — now RUN, all green:
  - fit suite 5/5 (ts/workspace/test-fit.ts)
  - hot-reload gate 6/6: 3 widths × (solve + re-solve + re-emit + live counts),
    9 ops on one log; resize view-only; re-emit byte-identical at every width
    (ts/workspace/test-hot-reload-gate.ts)
  - frame suite pass (ts/test-frame.ts)
  - measure-hot-reload live: 129 events / 44 ops, fold 0.6ms, render 0.5ms,
    re-emit 0.6ms (1440px solve 138.4ms is a single-shot cold value, not a gate claim)

### Notable
- First run of the hot-reload gate suite red (5.8s timeout) — transient: it raced
  the army's live cargo/wasm rebuild. Re-run clean. Data point for T38 §1.3
  (cumulative gates under live writers are unreliable, not defects).

## 4. Left to the user (all user-gated, none mine)

- The 6.1 fold of the proposal above (verify + verdicts first).
- Face Law §9 verdicts on :5175 / :4184 / rungs.
- rung-04 FIRST PATIENT (Tue Aug 11).
- Cumulative verify.sh on a settled tree (army still writing).
- model-contract 7.1 price + margin decision.
