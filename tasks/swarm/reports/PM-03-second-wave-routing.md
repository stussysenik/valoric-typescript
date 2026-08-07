# PM-03 dispatch — second-wave routing (2026-08-07)

Adjudications from the second dispatch wave. Each item names evidence and
the route. The manifest has been regenerated (`node tasks/swarm/gen.mjs`)
and the board gate re-run (`node tasks/swarm/check-swarm.mjs`): **PASS —
32 lanes, 77 owned paths, zero overlaps, acyclic deps, every open change
has a custodian.**

## 1. BOARD RED → GREEN: media-factory had no custodian

**Evidence:** `check-swarm.mjs` failed `change media-factory has unchecked
tasks and no owning lane`. The change (proposal + spec + 5 unchecked
tasks) was authored outside the board: the launch workbench is
`apps/launch-demo/**` (lane 19's), and media-factory's task 3 names that
workbench's status rail. No lane claimed `openspec/changes/media-factory/**`
or `DOCS/MEDIA-FACTORY.md`.

**Route:** lane 19 gains the media-factory change: mission refreshed from
"launch checkpoint demo" (closed, §191 4/4) to "media workbench", owned
paths + `openspec/changes/media-factory/**` + `DOCS/MEDIA-FACTORY.md` +
`apps/media-factory/**`, first slice "red-first media round-trip fixture".
The generated-project round trip is the launch loop's own shape
(acquire → fold → preview → edit → propose → publish → reopen), so the
lane's existing seams (`ts/launch.ts` runJourney, the esbuild build) carry
the change — no new dependency.

## 2. First-wave item 5 → RESOLVED: the app.ts:836 ownership hole is closed

**Evidence:** the P1 finding (`catch {}` silent swallow, lane 25) was
verified still live at `ts/canvas/app.ts:836-838` (a `JSON.parse` inside a
log-replay `catch {}` — a corrupt persisted document would be swallowed
silently, violating the T23 boot refusal law).

**Route:** lane 04's claim extends to `ts/canvas/app.ts` (it already owns
the canvas face siblings `painter.ts` and `render.ts`); the mission names
the fix so a lane-04 session picks it up. No new lane needed.

## 3. First-wave item 1 → CLOSED, no action: lane 03's ACTIVE_PATH gap

**Evidence:** `core/src/theme.rs:18` now ships `pub const ACTIVE_PATH:
&str = "theme:active"` and the design-system change is 9/10 closed
(`cargo test -p valoric-core --test theme` green). The survivor's API is
the API; no re-adjudication needed.

## 4. Lane 08 (rung-07) → NO ADJUDICATION: live builder, gates closing

**Evidence:** the budget's collision storm (3 entries, zero bytes written)
resolved itself — the surviving session is building: rung-07 tasks 1.1 →
4.1 closed on green gates through 20:4x (8 of 9 closed at dispatch time),
the test file passes 11/11 in-tree (`node --experimental-strip-types
--test apps/rung-07/test-rung-07.ts`), and `probe.ts` (browser probe,
session evidence) is on disk. Remaining: 4.2 (browser E2E evidence) and
5.1 (leg note for PM-01). The lane is safe; further sessions must not
overwrite the survivor's API (`Rung07Runtime.boot(io, relay.call, project,
ticker)`, `buildDeviceLog`, `POINT_PATH`).

## 5. OWNERSHIP NOTES FILED (this dispatch wave touched unowned files)

- `tasks/swarm/MANIFEST.md` — the board itself; unowned in the first-wave
  allocation (only its artifacts `agents/` and `budget/` were claimed).
  Adjudication requires editing it; this report + the checkpoint are the
  note. Recommended: add it to lane 28's claim (PM-03 "keeps the board
  honest") or lane 26's (the gate's source of truth).
- `tasks/swarm/gen.mjs` — **defect fixed**: a regeneration wrote
  `sessions: []` unconditionally, silently erasing every lane's checkpoint
  ledger (collision yields, open_slice flags, the 150k-cap audit trail) —
  and `check-swarm.mjs` cannot catch it (it only checks `cap`). The fix
  preserves `sessions` + `open_slice` from the prior file. Ledgers verified
  intact after regen (agent-08: 3, agent-14: 6). This is the highest-value
  finding of the wave: the board's audit trail was one `gen.mjs` run from
  oblivion.

## 6. RECONCILIATION — the media-factory author expected lane 33; the board is 32

`openspec/changes/media-factory/tasks.md` opens with "lane claim: unclaimed
on the board; sessions recorded in tasks/swarm/budget/agent-33.json pending
PM-03 adjudication". No `agent-33.json` exists; `check-swarm.mjs` asserts
exactly 32 lanes. The adjudication (item 1) routes the change to lane 19 —
the tasks.md header line is now stale (a lane-19 session may rewrite it;
the board gate is the binding record, and it PASSes with the lane-19
route). The change has a live author session writing `apps/media-factory/`
(`test-media-factory.ts` 20:54, `stages.ts` 20:55, task 1.1 closed) — its
checkpoints should go to `budget/agent-19.json`, not a phantom agent-33.

## 7. Parked, not adjudicated (user gates, per PROTOCOL §7)

- Lane 18 re-mission (auto-sync contradiction) — the first-wave report's
  re-scope proposal stands; the user chooses.
- T1-T8/T10/T30 doctrine promotion — user's act.
- The three parked DECIDE sittings (durable, ledger, relay questions) —
  defaults stand until the user rules.
- `tasks/state.json` gates record ("verify.sh FAIL exit 1, wasm-pack RED
  mid-flight lane 03") is stale — lane 03 landed (theme 7/7, cargo green);
  a fresh cumulative run belongs to PM-01 (lane 26), not this wave.
- Live-writer census at dispatch: lanes 08 (rung-07 build, 8/9 closed),
  09 (rung-08 build), and the media-factory author session are all
  mid-slice — no further dispatch action needed; do not overwrite their
  files or budgets.
