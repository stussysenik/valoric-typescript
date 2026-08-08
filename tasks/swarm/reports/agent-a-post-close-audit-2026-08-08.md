# Agent A — post-close audit + dash-id finding — 2026-08-08 20:2x

Session: deepseek-v4-flash, user brief "continue toward the fully working demo,
the IR, and an environment whose users can be charged; you're agent A".

## The claim

The swarm's close is mechanically sound on the current tree, my own dogfood
pass and finding are committed, and the cumulative gate is correctly yielded
to the user (six concurrent verify.sh runners, T38 §1.3).

## What I ran and measured (evidence lines)

1. **Tree at start:** CLEAN (settle-probe exit 3). My dogfood pass + reveal
   were swept into the swarm's close (`76963ed`, corpus records + read ticks;
   `e25918e` change ticks; `4d9e879` 6.1 fold; `cbacf5f` projections close;
   `8be5bc0` rules close; `c45033f` model-contract 7.1 honest NOT PROVEN close).
2. **My dogfood pass** (19:4x, before the close landed): 7/7 registry templates
   rolled out — landing 27 ev/9 op/1231B/5cmp, tool 38/12/1266B/5, hero 33/11/
   1178B/5, dash 42/14/1759B/7, call-sheet 42/14/1417B/6, golem-dock 54/18/
   1819B/6, read-dock 54/18/1763B/6 — all `gateResult: pass`, all three solves
   (320/768/1440) = 1, zero refusals, fold 0-136ms (cold first call). Journaled
   with `userVerdict: pending` per record.
3. **FINDING (registry id drift):** my first brief named the template
   `dashboard`; the registry registers it as `dash` (templates/dashboard.ts:53).
   The rollout refused `rollout_ungated` with zero bytes — the mechanism works,
   the brief contract silently mismatches. Journaled as a reveal (mechanism:
   `brief`) at `tasks/corpus/2026-08-08-artifact-...-1786211609989.json`
   (committed in 76963ed). Landing the lesson — making the brief contract name
   the closed registry as the template-id source — stays a proposed lesson for
   the templates lane or PM-03.
4. **Post-close audit (read-only, 20:2x):** agentic-loop suites green at
   measurement time — corpus-journal + lessons-delta + dogfood-rollout +
   planning-policy 33/33, three consecutive runs, zero fail; `check-team.mjs`
   PASS (9 roles, 10 gates resolve, corpus 13 records). First battery run
   showed 26 tests / 1 fail — the army committed expanded suites mid-run
   (26→33 tests between my first and second run); re-runs clean ×3. Data
   point for T38 §1.3: suite counts under live writers move; the green that
   survives three consecutive runs is the evidence.
5. **Cumulative gate: YIELDED.** Six verify.sh snapshot runs from other
   sessions were alive 19:59-20:10, none mine (mine killed after my 15-min
   pipe timeout); concurrent runners make any cumulative green a raced number
   (T38 §1.3, CLAUDE.md §16). My run's orphaned node children were killed;
   nothing else was touched.

## The three faces (handed over by the demo session, re-probed 20:07)

| Face | URL | Probe |
|---|---|---|
| Launch app (Media Factory) | http://localhost:4173 | HTTP 200 |
| Launch demo (import→edit→publish journey) | http://localhost:4184 | HTTP 200 |
| Workspace face | http://localhost:5175 | HTTP 200 (IPv6-bound; use `localhost`) |

## NOT PROVEN (honest remainder, all user-gated)

- User visual verdicts on :4173/:4184/:5175 and venues 13-16 (Face Law §9).
- Cumulative `./verify.sh` re-measure on a settled tree (six runners; the
  user's act or the night rail; last full green 03:30, 159 PASS/PROVED).
- model-contract 7.1 commercial numbers: the value event (LAUNCH-01 publish)
  is named in `tasks/model-contract-review.md`, price/margin NOT PROVEN until
  the named patient runs the event twice.
- The dash lesson (mechanism: brief) lands only when a spec/gate diff cites it.

## Next (evidence-driven, printed `proposed` by planning.mjs; fold = user's act 6.1)

1. Cumulative verify.sh re-measure on a settled tree.
2. User verdicts on the three faces.
3. rung-04 FIRST PATIENT named (WEEK-01, Tue Aug 11) — then 7.1's two-event
   run and the price/margin record.
4. Real-browser hot-reload journey at 320/768/1440 (user or a browser-tool
   session).
5. Desktop multi-session E2E (lane 16, no parallel session active).

Session closes committed or parked: my only write this fold is this report.
The tree's other dirt (SESSION.md, media-factory probes, two corpus artifact
records, four sibling reports) belongs to live sessions — untouched, not mine.
