# Proposal: rung-01 — static landing page, the first full round trip

> **Status:** proposed 2026-08-07.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — Aug 8 target, first rung.
> **Language:** TypeScript only — T1 agreed (the rung touches no core surface).
> **Depends on:** ledger (closed), canvas (closed), emit-react (closed).

## Why

DOCS/APP-LADDER.md locks the building method: **no features, only full round
trips.** Rung 01 is the smallest circle the product claim can travel: a blank
document, pointed at (the point verb), emitted to React, run in a browser,
published, and reopened to identical bytes. Everything after it — wire, motion,
import, data, two devices, an agent — is a harder rung on the same circle.

The product claim (`CLAUDE.md` §1) is falsifiable here at its smallest size:
**an edit made in one verb is an event on the document, and every other view
sees it.** Rung 01 proves the *document* leg of that: the events the point verb
writes are the events the emitter reads are the events the published artifact
carries. No bridge, no sync, no export — the rung refuses them by name.

## What it refuses

- **Interactivity.** No click handling, no state nodes, no live data. That is
  rung 02. A rung-01 document with a wire node is a refusal, named.
- **Motion.** No timeline, no playhead, no `expr/clock`. That is rung 03.
- **Import.** No brownfield source. That is rung 04 (patient is a user gate).
- **Server work.** No relay, no accounts, no auth. Rungs 07+ and the named
  deferred list (`DOCS/LAUNCH-FACTORY.md`).
- **A new canonical DSL.** The document is the v0.1.0 log. The rung only
  reads it, folds it, emits it, packs it.

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-rung-01.ts` fails red before
the rung's code lands, then proves: the pointed document folds to a
grammar-valid state; the emitter produces deterministic files from it; the
emitted app builds and serves; the publish artifact unpacks and replays to
byte-identical document events.

The browser mount itself is not self-certified: the session serves the app
and probes the DOM in a real browser, and says so (`CLAUDE.md` §5,
`NOT PROVEN` where unproven).

## Open questions

None. The rung is specified; the ladder is the backlog (`DOCS/APP-LADDER.md`
Rules).

## What closes it

1. `apps/rung-01/` ships as a real project: document events, emitted app,
   host page, refusal list, gate leg.
2. `verify.sh` runs the rung leg and prints what it proved.
3. The session's browser probe (chrome-devtools) is recorded as evidence in
   `tasks/state.json` — the face verdict stays the user's.
