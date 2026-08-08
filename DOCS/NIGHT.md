# NIGHT — the unattended karpathy loop

Status: active, 2026-08-08. The overnight rig: opencode + `deepseek-v4-flash`
running the repo's own factory loop unattended, with a hard cost cap. Git is
`DOCS/GIT-PROTOCOL.md` (T38, T45) — gate-green phases are committed by the agent so
the morning starts clean; in-flight churn is never committed. `CLAUDE.md` is
the law; `DOCS/AGENT-REASONING.md` is the contract; `CODEX.md` sets the
verification cadence.

## The three layers

| Layer | Where | What it does |
|---|---|---|
| Local launcher | `night.sh` | Budget/time-capped loop: one `opencode run` per phase, JSON cost accounting, crash-resume, settle gate, stop reasons, stale-session sweep (DEV-OPS §1: report-only unless `NIGHT_STALE_KILL=1`) |
| Harness agent | `.opencode/agent/night.md` | The loop protocol: one slice per fresh session, gate-first, T45 commit, handoff, marker line; denies push/force/browser/subagents; the first phase reads `tasks/corpus/` + the last lessons delta before proposing next (CLAUDE §15 — acting without reading is guessing) |
| Per-model config | `.opencode/opencode.json` | `deepseek-v4-flash` context 150k / output 8k caps (the provider bills ~full window per call, so the cap is the price), chrome-devtools + sequential-thinking disabled |

## Run it

```sh
./night.sh                        # defaults: $2.00, 8 phases, stop 07:00, 45m/phase
NIGHT_BUDGET_USD=3 NIGHT_STOP_AT=09:00 ./night.sh
NIGHT_MODEL=opencode-go/deepseek-v4-pro ./night.sh   # pricier override, same rig
```

One phase per fresh session is deliberate: every new context costs ~36k billed
input tokens regardless of content, so the levers are phases-per-night and
steps-per-phase — not prompt size. The agent is instructed to stop at one
commit and hand off; the launcher kills wall-capped phases and resumes them by
session id (crash recovery), and stops on: time cap, cost cap, refusal
(user-gated item), stall (no commit, no marker, no fresh handoff), or an
unsettled tree. A phase that dies at the 150k context cap having written a
handoff is auto-resumed by a fresh session — the handoff is the continuation
record, so this is the loop's normal rhythm, not a failure.

Settlement is a bash pre-flight, not an agent duty: before each phase
`night.sh` runs `tasks/night/settle-probe.sh` (60s window, porcelain + mtime
snapshot), so a live writer is detected at ~zero cost and the phase refuses
without spending a token; the verdict + git state are injected into the
phase brief. The agent never re-derives the tree with sampling loops. The
60s window alone is not enough (two refusals, 02:5x + 03:1x: a writer firing
every few minutes can miss the window and write DURING the phase): the brief
also carries the phase-start mtime anchor (the newest tracked-file mtime at
launch), and the agent takes ONE post-load stat sample — any tracked mtime
newer than the anchor is a live-writer refusal (`NIGHT_REFUSED: live-writer
(mtime newer than phase start)`), not a settle. That anchor check is the
02:5x/03:1x lesson mechanized (handoff's single next action). This is the
night instance of the universal settle law — `CLAUDE.md` §16, T47: the
same probe and the same anchor gate every job, night or day.

## Morning report

`tasks/night/state.json` (cumulative cost, tokens, last session, stop reason),
`tasks/night/handoff.md` (last phase handoff — the continuity record), the
journal `tasks/night/run-*.log`, per-phase raw JSON, `tasks/session.log`, and
the `tasks/state.json` fold. Resume tonight by running `./night.sh` again —
state and handoff persist; the first phase reads them.

## Safety rails

- Never pushes, force-ops, cleans, rebases, or publishes (agent denies them).
- The settle gate (Phase 0) is mandatory on a dirty tree: gates green → one
  phase commit; red → park, report, no commit.
- Commits only when the phase's own gate + `pnpm check` are green and the tree
  shows only the phase's bytes. User verdicts, refusals, and visual claims are
  never produced unattended — they are the user's act.
- The agent may self-grant permissions it needs by editing
  `.opencode/opencode.json`, recorded in the handoff; the destructive rails
  (push/force/clean/rebase/checkout --/rm -rf/stash drop/publish) and the file
  scope (repo only, plus read-only `~/Desktop/valoric`) never come off.
- Cost accounting reads `step_finish` events (`part.cost`); the run stops
  hard at the budget. The user can stop a live run with `kill` on the
  `night.sh` PID at any time; a killed phase resumes via `--session`.

## Failure modes

| Symptom | Cause | Heal |
|---|---|---|
| `another run is active` | stale `tasks/night/.lock` | remove the lock (only if no live run) |
| `live-writer` stop | a live session is writing tracked files | the probe caught it pre-flight at $0 cost, or the phase's post-load anchor sample caught an mtime newer than the phase start; stop the other session, relaunch |
| `unsettled-tree` stop | a done phase left tracked churn | read the handoff, commit or park manually |
| `stalled` stop | a phase neither committed nor marked AND wrote no fresh handoff | check the raw JSON, resume with `--session` |
| `context-cap` (auto-resume) | a phase died at the 150k window mid-slice | no heal needed — the launcher sees a fresh handoff and starts a fresh session that continues from it |
| `refused` stop | only user-gated items remain | the loop converged; night's work is done |
