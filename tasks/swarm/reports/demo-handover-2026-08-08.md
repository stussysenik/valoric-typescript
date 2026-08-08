# Demo handover — agent A (2026-08-08 20:1x)

The user's goal: fully working demo, the IR proven, an environment that creates
value users pay for. The mechanical half is closed; what remains is the user's
side of the gates. This report is the handover checklist.

## The demo is served, now

| Face | URL | Probed | What it is |
|---|---|---|---|
| Launch app | http://localhost:4173 | HTTP 200 | `apps/launch/dist` — "Valoric — Media Factory" |
| Launch demo | http://localhost:4184 | HTTP 200 | launch checkpoint demo (the import→edit→publish journey) |
| Workspace face | http://localhost:5175 | HTTP 200 | the product GUI (vite; binds IPv6-only per the recorded 127.0.0.1-vs-[::1] note — `localhost` resolves it, curl must use `[::1]`) |

All three re-probed green this session (20:07). The workspace face was already
served — the earlier "down" reading was the IPv6 binding, not a dead server.

## What needs the user's eyes (the open gates)

1. **Workspace face** (`:5175`) — task `workspace` 11.1: "Serve, hand the URL
   over, stop — the user's live review verdict lands in NOTES.md; gate re-runs
   after the review."
2. **Design system** — task `design-system` 5.2: a `REVIEW` verdict line in
   `tasks/session.log` — "designed" or a named gap. No self-certification.
3. **Launch demo** (`:4184`) — the checkpoint journey verdict.
4. **Launch app** (`:4173`) — the Media Factory surface verdict.
5. **Venue apps 13–16** — visual verdicts (rung-13/14/15/16 gates green
   mechanically; verdict is the user's, law §9).
6. **Browser leg** — the frame gate's real-browser journey at 320/768/1440 with
   live event/op counts (no browser tool in the agent's set; the falsifier
   widths are green headless).

## The commercial line (model-contract 7.1, closed with honest NOT PROVEN)

`tasks/model-contract-review.md` names the value event (LAUNCH-01: a person
imports or describes a page, edits the running result, and publishes it without
a handoff; activation = publishing an artifact they would show another person)
and the persona. What closes the line:

1. **The user names the patient** (rung-04 first patient, WEEK-01: Tue Aug 11).
2. The named user runs the event **once** (face verdict), then **repeats** on a
   second artifact — the repeat is the experiment.
3. Price, provider cost, compute, storage, review cost, gross margin get
   recorded against those two events — or the NOT PROVEN lines stand.

## Not mine, not run

- Cumulative `./verify.sh` re-measure: army live (18+ opencode procs at last
  fold, CPU-active at 20:07) — T38 §1.3; last full green 03:30 (159 PASS/PROVED),
  superseded by rules/projections/read/edit/model-contract closes + PM-01 wiring.
  The re-run is the user's act or a settled night rail.
- `tasks/state.json` next[] fold: the user's act (agentic-loop 6.1).
