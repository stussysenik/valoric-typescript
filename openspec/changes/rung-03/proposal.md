# Proposal: rung-03 — animated hero, the motion verb goes live

> **Status:** proposed 2026-08-07.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — Aug 10 target.
> **Language:** TypeScript only — T1 agreed.
> **Depends on:** rung-01 (circle), rung-02 (interactive runtime),
> product-horizon Wave E motion slice (closed — `ts/motion/index.ts` typed
> timeline edits).

## Why

Rung 02 made clicks journal. Rung 03 makes *time* a first-class verb in the
running artifact: a hero whose motion (timeline, playhead, `expr/clock`)
plays in the emitted app, and a playhead drag that journals valid clock ops
on the same document. Motion is document data (v0.3.0/expr law), so the
running artifact must read the same typed motion the core evaluates — the
parity already pinned by the closed motion slice (evaluateMotion mirrors
core `motion_value`, FX 4096 fixed point).

The hero is the smallest motion round trip: one moving element, one
timeline, one clock expression, play and playhead drag, reload replay,
undo.

## What it refuses

- **The runtime holds no eased reads.** The eased value is computed through
  the core's typed motion evaluation at every frame — the preview may not
  drift from `evalAt` (the v0.3.0 absence gate, unchanged).
- **No free-floating clock.** Every clock write is an `expr/clock` op with
  `kind: 3` when absent (T23 boot law) — a malformed clock write is a
  named refusal, zero bytes.
- **No second timeline model.** The timeline in the app is a read of the
  document's motion nodes; a drag journals typed motion ops through the
  closed `ts/motion/index.ts` seam (curve 0..=3, `at >= 0`, `duration > 0`).
- **No import, no server.** Rungs 04 and 07+.

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-rung-03.ts` fails red first,
then proves: a playhead drag journals valid clock ops; the folded state
passes the grammar gate; the emitted app's playhead value agrees with the
core's `evalAt` at the same clock (pinned literals, FX 4096); a reload
replays byte-identically and boots clean (T23); undo restores the pre-drag
timeline; a refused token changes no byte.

## Open questions

None. The rung is specified.

## What closes it

1. `apps/rung-03/` ships: the hero document (moving element, timeline,
   clock expr), the motion runtime (play + playhead drag → typed motion
   ops), the emitted app, host page, refusal list, gate leg.
2. The session records the browser E2E (play → drag playhead → journal →
   reload → undo) as evidence; the verdict stays the user's.
