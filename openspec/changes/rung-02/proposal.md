# Proposal: rung-02 — interactive counter card, the wire verb goes live

> **Status:** proposed 2026-08-07.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — Aug 9 target.
> **Language:** TypeScript only — T1 agreed.
> **Depends on:** rung-01 (the round-trip circle), verbs (closed), expr (closed).

## Why

Rung 01 proves the document circle for static pointing. Rung 02 makes the
wire verb real in the *running artifact*: a person clicks a button in the
emitted app and the click is **an event on the same document** — journaled,
folded, undoable, replayable. The counter card (button → state node →
expression ref) is the smallest interactive round trip.

This is the claim's falsification point: the emitted React app is not a
decoy that mirrors the document; it *is* a reader/writer of the document.
A click in the browser appends the same `kind:set` event a point-verb edit
appends, and the fold everyone reads moves together.

## What it refuses

- **The runtime is not a second model.** The browser runtime journals
  through the same TS surface (`ts/index.ts` op law, grammar gate before
  append) — no hidden counter state, no `useState` shadow document, no
  in-memory store that disagrees with `fold(events)`.
- **No motion.** Playhead and clock stay out; that is rung 03.
- **No import, no server.** Rungs 04 and 07+.
- **An unwired element does not react.** A click on a node with no wire is
  a named refusal in the runtime (`rung02_unwired_click`), zero bytes.

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-rung-02.ts` fails red first,
then proves: clicks journal typed events; folded state agrees with the
runtime's own readback; undo replays the document to the pre-click state;
a reload replays byte-identically (T23 boot-clean law).

## Open questions

None. The rung is specified.

## What closes it

1. `apps/rung-02/` ships: the counter-card document (button wired to a
   state node; display is an expression ref), the interactive runtime, the
   emitted app, host page, refusal list, gate leg.
2. The react emitter extension (wire-verb clicks) is owned by this rung.
3. The session records the browser E2E (click → journal → reload → undo) as
   evidence; the face verdict stays the user's.
