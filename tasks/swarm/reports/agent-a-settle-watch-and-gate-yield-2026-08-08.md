# Agent A — settle-watch, independent gate checks, gate yield — 2026-08-08 20:5x

Session: agent A continuing the user's goal — "fully working demo + IR + an
environment that has created value for the users to be charged for." Tree
state: LIVE all session (parallel agent-A/B slices landing commits, the
templates-six session mid-edit, rung emits rebuilt mid-probe). Zero product
bytes written; report + session.log line are my only writes.

## 1. Settle watch — the cumulative gate's legal precondition never held

Six settle probes across ~40 minutes (20:29 → 21:11). Every window caught
tracked or untracked movement:

- 20:30 — apps/rung-12 emitted Scene.hx/Main.hx + rung-08 count.jsx rebuilt
  during a 120s probe (phase start 20:29:09).
- 20:35 — apps/rung-06 emitted rung06/1.vue + 1.svelte rebuilt during a 240s
  probe (phase start 20:31:36).
- 20:43 — apps/launch-demo/runtime.ts + templates/registry.ts + templates/
  test.ts + ts/launch.ts + ts/test-launch-checkpoint.ts all modified during a
  180s probe; a new report (agent-a-demo-goal-continuation) mid-write.
- 21:11 — apps/rung-12 emitted rebuilt again during a 240s probe; two new
  commits landed mid-probe (59f971c slice-4 battery, ed8a35e slice-4 record).

Per T38 §1.3 + the slice-3 drain observation (one runner per ~25 min,
single-runner re-measure legal only after the last exits + CLEAN probe):
yielded. The cumulative gate stays the user's act or a settled night rail.

## 2. Independent gate checks on the current tree (read-only, no cargo)

- `pnpm check` (oxlint + tsc --noEmit): GREEN, exit 0 — measured twice.
- The one red I caught (20:41: `replayLog` + `validateProposalOp` missing from
  their importers) was the launch lane's in-flight export rename — both exports
  present at the next read (runtime.ts:40, launch.ts:89), tsc 0 errors after.
  The live-writer churn lesson, independently re-observed.
- The launch fix those files carry (acquire gate + replay boundary, b3531ca)
  is type-clean and its consumers' suites are the lane's (8/8 per their
  report); I did not re-run their suites mid-edit.

## 3. Demo faces at session close — all three 200

| Face | URL | Evidence |
|---|---|---|
| Launch app | http://[::1]:4173 | 200 in 4ms (apps/launch/dist) |
| Launch demo | http://[::1]:4184 | 200 in 4ms (launch checkpoint journey) |
| Workspace face | http://[::1]:5175 | 200 in 17ms — was 000 at 20:40-21:00 (vite process alive but unresponsive; a restart window, self-recovered) |

## 4. The goal's mechanical state — corroborated, all changes closed

- **Demo**: three faces served; the crash class the 19:5x probes exposed is
  closed by construction (live-model proposals refuse by name, zero bytes,
  never throw — b3531ca, the checkpoint contract held).
- **IR**: five projections of one document (react/flutter/svelte/vue +
  tokens-as-theme-nodes) — projections/rules/edit/read/agentic-loop changes all
  closed and committed; the v1.0.0 remainder is the user gates + the freeze
  property (no fixture predates the current format) + the cumulative re-measure.
- **Charge line**: model-contract 7.1 closed (c45033f) with the honest ledger —
  the value event is named (publish an artifact you'd show someone); price,
  provider cost, compute, storage, review cost, margin all NOT PROVEN until a
  named user completes and repeats the event (patient, Aug 11; verdicts).

## NOT PROVEN (unchanged — the user's acts)

Cumulative ./verify.sh on a genuinely settled tree (no window held this
session; the 20:03 user run's five FAILs are race artifacts — named in
agent-a-demo-goal-continuation §2), visual verdicts on :4173/:4184/:5175,
rung-04 FIRST PATIENT, price/margin, live-model output quality, real-browser
320/768/1440 journey. Committed per T45 (finished record bytes); the remote
push stays the user's act.
