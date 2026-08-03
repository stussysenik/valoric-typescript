# nav — NOTES

## Design Decisions Taken

**Screens are nodes, not a top-level array.** 
Adding a top-level array would break every fixture, golden, and stored ledger, and buys nothing. A screen expressed as a child layout node inherits the existing canvas, inspector, and rendering systems for free. We use a specific tag code `tag: 7` to represent an `NScreen` router node, keeping the core state schema-blind and preserving target-blindness.

**The current screen is a cell (state field), not a runtime field.** 
Making it a cell (represented as a field `at` on the router node) ensures that the active screen is pure document state. This means `state = fold(events)` carries it, concurrent sync/playback/clone carry it without extra code, and ⌘Z undo works as a Back action natively.

**Navigation is `ASet` (set event), not a new action.** 
Because `ASet` (our standard set operation) carries a literal value (e.g. index/string), grammar validation can decide dead links statically. No runtime branch for an unknown screen needs to exist.

**Index all screens, render one.** 
Offscreen screens can have wires or motion properties; these should parse and evaluate correctly in the background, but the canvas layout ignores them (no box/hit test) when they are offscreen.

## Named Limits

- **No history stack.** An in-app Back button must explicitly set the router's active screen. Forward/backward history tracking is out of scope for the simple core log and is left to the client if needed. ⌘Z undo remains the native back mechanism.
- **No nested routers, no router in a repeater.** Refused by grammar checks.
- **No overlays.** Modals and sheets are not supported in this change.
- **Editing offscreen elements.** The canvas editor operates on the active screen. You edit a screen by navigating to it.
