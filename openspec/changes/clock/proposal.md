# Proposal: clock (time becomes a value)

> **Status:** proposal + spec, no code until the user approves.
> **Language:** TypeScript + Rust — T1 agreed.
> **Depends on:** `nav` closed and gate-green.

## Why

The timeline and play transport require a formal definition of time inside the document model:
- `Play` advances time and drives motion curves.
- The Timeline and inspectors show motion properties based on clock-driven edges.
- Wall time is for timing metrics, but logical elapsed milliseconds inside the document must be deterministic and replayable.

The sibling Haxe tree already proved the layout of the clock concept. We port the laws to our TypeScript/Rust architecture.

## What Changes

We introduce the clock cell configuration into the document state.

- **`state.clock` (or a designated clock path):** A dedicated path (e.g. `expr/clock`) which represents the clock node (carrying `kind: 3`).
- **Time is elapsed milliseconds, logical and injected:** The shell passes the delta time (frame duration) to the core. The core never reads wall-clock APIs, keeping replay 100% deterministic.
- **Play action advances the clock cell only:** Playback is executed by appending `Set` events to the clock cell's `value`.
- **Motion-carrying is derived:** A node's field is motion-carrying if it is wired to the clock or evaluates a motion curve using the clock. Timeline rows are derived directly from these edges.

## What This Change Does Not Do

- **No keyframes or easing authoring:** Handled by a future motion scholar pass.
- **No multiple clocks:** A single document-wide clock is sufficient for v0.
- **No frame-exact playback session replay:** Coalescing collapses frame deltas to keep the ledger size bounded.

## Open Questions for the User

1. **Clock cell path:** We represent the clock as a node at path `expr/clock` with field `value`. This avoids changing the root document schema.
2. **Unit:** Milliseconds as i64, since the ledger is integer-only.
