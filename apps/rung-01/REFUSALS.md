# REFUSALS — rung 01

The falsifiable claim: **one document, pointed, emitted, published,
reopened to identical bytes — with nothing this rung refuses smuggled in.**
The boundary gate (`apps/rung-01/document.ts`) refuses every construct
below by name; a refused construct appends zero bytes.

## Refused constructs

| Construct | Refusal | Why |
|---|---|---|
| Any `wire:` node | `rung01_unwired` | Interactivity is rung 02 |
| Any `motion:` node | `rung01_static` | Motion is rung 03 |
| Any `expr/clock` or `expr/` node | `rung01_static` | Time is rung 03 |
| An unregistered emit target | `unregistered_source` | The registry law, unchanged |
| Corrupt publish bytes | `publish_invalid_header` / `publish_truncated` / `publish_unexpected_bytes` | The pack law, unchanged |

## What this rung does not prove

- The browser mount is session evidence, not a gate: the served app was
  probed in a real browser by `data-path` and reported, but the visual
  verdict is the user's (`CLAUDE.md` §5, Face Law).
- Nothing here moves: no clicks (rung 02), no time (rung 03), no import
  (rung 04). A rung-01 doc that appears to move is a bug, not a feature.
