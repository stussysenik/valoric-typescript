# rung-02 refusals — the wire verb goes live, and what it refuses

The falsifiable claim (openspec/changes/rung-02/specs/roundtrip/spec.md §1):
**a click in the running emitted app is an event on the document — journaled
through the same typed surface, folded into the same state, undone by the
same undo, replayed by the same reload.** The emitted app holds no shadow
document.

A refused act appends zero bytes and names the construct. The list below is
the complete set this rung recognizes; nothing else is refused by name.

| Construct | Refusal |
|---|---|
| Click on a node with no active wire | `rung02_unwired_click` |
| The store rejects the persist write (disk full, quota, io) | `persist_failed` — the in-memory log stays authoritative, the store keeps its last settled snapshot, the next settle point retries |
| Wire from a node to itself | `self_wire` (graph law, unchanged) |
| Wire to a missing node or field | `orphan_wire` (graph law, unchanged) |
| Wire already active (fwd == inv, undo would re-apply) | `duplicate_wire` (graph law, unchanged) |
| Any motion/clock construct in the document | `rung02_static` — motion is rung 03 |
| Unregistered emit target | `unregistered_source` (registry law) |
| A corrupt log at boot | a corrupt complete line refuses `corrupt_log_line` at the load boundary — boot never throws, zero bytes; a replay that cannot fold is the named grammar refusal of the first refusing op; the valid prefix boots (T23) |
| A display read the document cannot evaluate (wire cycle, missing node) | the core's named eval error; the readback returns null, never a throw |

## What this rung is

- One document: a button wired to a count, a display that is an expression
  ref over the count, and the click's effect as pinned arithmetic
  (`expr/click`, `add(count, 1)`) — all ordinary events on the v0.4.0 log.
- One runtime (`apps/rung-02/runtime.ts`): reads the document by folding the
  same log it appends to. `readback == fold(events)` is asserted by the gate
  after every simulated click. No `useState` counter, no in-memory store that
  disagrees with the fold.
- One emit extension (`ts/adapters/react/emit.ts`): a node an active wire
  leaves carries `onClick={() => wireClick('<path>')}`; a node a display
  expression refs renders `{readExpr('<expr-path>')}`. Both import the
  runtime module deterministically. Identical state → identical bytes.

## What this rung is not

- Not motion: no playhead, no clock, no `expr/clock`. Rung 03 owns that; a
  motion node in this document is refused.
- Not a server: no relay, no accounts. Rungs 04 and 07+ own those.
- Not a second model: the runtime never copies the document into component
  state. The UI subscribes to the runtime's folded snapshot
  (`useSyncExternalStore`); the snapshot is `fold(events)`, replaced only by
  a journaled write.

## NOT PROVEN

- The browser mount: the built app at `apps/rung-02/dist/` serves and is
  probed by the session, but the face verdict is the user's (CLAUDE.md §5).
- Button label text: the emit grammar renders document children and the
  display readback only; a bare button is honest to the grammar, not a
  design decision.
- The `readback == fold` equality is proven for the node leg's simulations;
  the browser leg's store is the same function over the same wasm, and the
  session's browser probe is recorded as evidence.
