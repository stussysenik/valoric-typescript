# Agent A slice 6 — cumulative race diagnosis + red-leg re-verification (2026-08-08 20:4x)

Session: deepseek-v4-flash, user brief: "continue working... goal: fully working
demo + IR + environment that has created value for users to be charged for;
you're agent A". Slice 6 of the agent-A series. The mechanical wave is closed
(slices 1–5 + army: read 10/10, projections 13/13, rules 10/10, edit 24/24,
agentic-loop 15/15 incl. 6.1, model-contract 7.1 with honest review). This
slice's claim: run the cumulative single-runner re-measure — the last
mechanical act — and diagnose every red.

## The cumulative runs raced live writers (T38 §1.3 class)

`./verify.sh` attempted twice (20:2x, 20:3x). Both runs FAILed with a
suspiciously specific leg set: `pnpm check` TS2305, launch checkpoint DAG
strictEqual, workspace shell, three-verbs TS leg. Diagnosis: the runs raced
the army's checkpoint fix — `ts/launch.ts` (mtime 20:19) was mid-write; the
acquire-gate fix `b3531ca` ("fix(checkpoint): live-model wire refusal —
acquire gate + replay boundary, zero-throw") landed 20:25:33, and five more
commits landed across my two runs (2ac83bb, 59f971c, ed8a35e, efa36ef,
65f86c1). The TS2305 (`validateProposalOp` missing) was the pre-fix tree; the
checkpoint DAG diff was the same class. The probes' oxlint red was the
untracked scratch probes (`apps/media-factory/probe-{a..d,verbatim}.test.ts`,
10 unused imports) — since moved out of the tree by the parallel agent.

## Every red leg re-verified green standalone on the current tree

| Leg | Standalone re-run |
|---|---|
| `pnpm check` (oxlint + tsc) | exit 0 (probes gone from the tree) |
| `ts/test-launch-checkpoint.ts` | 8/8 (was FAIL: strictEqual + TS2305) |
| `ts/workspace/test-gate.ts` | 2/2 |
| workspace legs (11 suites) | 65/65 incl. hot-reload gate 6/6, sync-adopt 10/10 |
| `ts/test.ts` (three verbs) | 25/25 |
| faces :4173/:4184/:5175 | HTTP 200 ×3 |

Nothing is a product defect; every red in my two runs was a race artifact or
scratch bytes — the same verdict slice-5 recorded independently.

## Runner-awareness check (the slice-5 lesson)

Wrapper-aware probe: `pgrep -fl 'valoric-verify-snap|verify.sh'` — no
`valoric-verify-snap` runners live. A settle-watch process (PID 19341, up
7+ min) is polling for `valoric-verify-snap|cargo test` and will fire
`tasks/night/settle-probe.sh 20` at the end of its 30-poll loop; its own
command line self-matches its grep pattern (it will count itself until the
loop ends). Per T38 §1.3 and the slice-5 lesson, the cumulative gate is
yielded to the army's watcher — one single-runner re-measure only.

## State of the goal

- Demo: three faces served and 200; every demo/IR gate green standalone.
  Verdicts are the user's (Face Law §9).
- IR: projections 13/13 + read 10/10 + rules 10/10 committed — import lanes
  close the IR story (one document, four emitters, round trips hold).
- Charge line: model-contract 7.1 ticked with honest NOT PROVEN economics
  (price/provider cost/margin = the user's named-value-event act); rung-04
  patient user-gated (Tue Aug 11); day pass on Vercel user's act.
- Cumulative gate: the LAST mechanical act — NOT PROVEN until the army's
  watcher fires the single-runner re-measure on a probe-CLEAN tree.

## Yields

Cumulative gate (the army's watcher owns the single-runner re-measure),
SESSION.md + SESSION.json + corpus + state.json (register/journal lanes).

NOT PROVEN unchanged: user verdicts, real-browser 320/768/1440 leg, live
model leg, rung-04 patient, 7.1 price/margin, cumulative gate, desktop E2E.
