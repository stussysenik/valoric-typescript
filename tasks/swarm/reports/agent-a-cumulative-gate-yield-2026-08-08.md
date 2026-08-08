# Agent A — cumulative-gate yield + handoff — 2026-08-08 20:2x

Session: deepseek-v4-flash, user brief: "continue toward the fully working demo,
the IR, and an environment whose users can be charged; you're agent A".

## The claim

This session verified what a settled tree could verify, then yielded the
cumulative gate under a live writer (T38 §1.3, CLAUDE.md §16). Zero product
bytes written; this report is the only write. The swarm's close is committed
(3578a7b..76963ed) and its reports document every mechanical gate.

## What I verified (evidence lines, timed)

1. **Tree at session start (19:5x):** CLEAN, settle-probe exit 3 twice.
2. **`pnpm check` GREEN on that clean tree** (oxlint + `tsc --noEmit` exit 0,
   silent pass) — the first tree-wide static gate re-measure after the
   army's wave; the scratch probe reds recorded at 16:1x no longer fire.
3. **Corpus evidence read before acting (law §15):** both journal records
   (team-contract, thinking-stack) + `tasks/lessons.mjs` fold — thin but
   present; the loop's law is satisfied, not skipped.
4. **Collision record:** seven concurrent `verify.sh` wrappers + two `cargo
   test` runs were live 19:59-20:10. My own run (started on the CLEAN tree)
   was killed by my pipe timeout, then confirmed raced; its orphaned process
   tree was killed by me (mine, not a revert-war). Six cumulative runs racing
   one cargo lock make any green a number that raced other writers' bytes.
5. **Re-probe 20:2x, 60s window: LIVE_WRITER** — `apps/launch-demo/runtime.ts`
   mtime moved during the window (another session is actively serving/wiring
   the launch demo right now). The tree is not gate-settled; the cumulative
   gate stays unclaimed.

## Why I did not run the gate again

A single-runner re-run would close the #1 `next[]` item — but only if the
tree stays quiet for the run's full duration (20+ min, cargo + 159 legs).
The launch-demo writer is live this minute. The honest record stands: last
full green 03:30 (159 PASS/PROVED), superseded by ~6 change closes + PM-01
wiring; the re-measure is the user's act or a settled night rail (demo
handover, 20:1x).

## Handoff — the goal's state, by the user's three terms

1. **Fully working demo:** served and probed HTTP 200 — :4173 (launch app),
   :4184 (launch demo), :5175 (workspace face; IPv6-bound, use `localhost`).
   Workspace mechanical half all green (fit 5/5, hot-reload gate 6/6, frame,
   measure 129 ev/44 ops). Open: the user's visual verdicts + the real-browser
   hot-reload journey at 320/768/1440.
2. **The IR:** mechanically proven — react/flutter/svelte/vue/tokens
   emitters + imports, target-blindness greps wired, projections change
   closed (cbacf5f). Nothing mechanical remains; demo the IR by using the
   served faces.
3. **Chargeable environment:** model-contract 7.1 closed with an honest NOT
   PROVEN review (`tasks/model-contract-review.md`) — value event named
   (LAUNCH-01 publish), price/margin unrecorded until the named patient runs
   the event twice. The user gates: name rung-04 FIRST PATIENT (Tue Aug 11),
   then the two-event run and the price/margin record.

## NOT PROVEN

- Cumulative `./verify.sh` on a gate-settled tree (live writer at fold).
- All visual verdicts (Face Law §9) on :4173/:4184/:5175 + venues 13-16.
- model-contract 7.1 price/margin (patient unnamed).
- Real-browser hot-reload journey, desktop multi-session E2E (lane 16).

## Close

Session ends parked, not in-flight: report written, orphaned process killed,
nothing else touched. The tree's dirt (SESSION.md, launch-demo runtime.ts,
corpus records, sibling reports) belongs to live sessions — untouched.
