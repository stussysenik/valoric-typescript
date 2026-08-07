# Design: design-system — tokens in the log, taste in the review

> **Change:** design-system
> **Release:** v0.2.x — "the face is designed, not styled"
> **Status:** design complete
> **Depends on:** canvas (face exists), ledger (fold), GEMINI.md (the DESIGN.md mandate)

## The one principle

**Power lives in the document; simplicity lives in the surface.** A child can drive an
AWS-grade system when every hard decision was already made and gated below the surface.
Nothing in the face is invented at render time. Every pixel is `UI = f(theme,
document)` with the theme being document data — so the model can propose a theme, the
type system disposes of it, and undo can take it back. This is the same law as the
canvas, applied to taste.

## Layer placement

```
┌───────────────────────────────────────────────┐
│ 4. SHELL     renders tokens; holds selection,  │  ephemeral state named
│              hover, drag states only           │
├───────────────────────────────────────────────┤
│ 3. ALGEBRA   theme folds from the log like     │  Rust → WASM
│              any state; token lookup is pure   │
├───────────────────────────────────────────────┤
│ 2. DATA      a `theme:` node: parametric maps  │  bytes, replayable
│              as fields (positive space)        │
└───────────────────────────────────────────────┘
```

## Tokens as data

A `theme:` node carries the parametric token map: color, type scale, spacing, radius,
motion duration/curve references. Fields stay integer-only (a color is a packed i64
`0xRRGGBB`; a type size is px; a duration is ms). The scale is closed — a new token is
a decision, not a convenience. Switching theme is one op: `set theme:active =
"dark"`, journaled, undoable, deterministic.

## The component inventory (first pass)

The face's components, each with named interaction states:

| Component | States (ephemeral, never in the log) |
|---|---|
| Canvas box | idle, hover, selected, dragging |
| Text | idle, selected, editing |
| Button (wired) | idle, hover, pressed, disabled |
| Playhead | idle, scrubbing |
| Inspector field | idle, focused, editing |
| Node (wire graph) | idle, hover, selected, wiring-from, wiring-to |

## The grep gates

- No `#[0-9a-fA-F]{3,8}` hex literal and no `\d+px` outside the token seam
  (`ts/design/tokens.ts` and the emitted token module).
- The shell's ephemeral states are named in code (`view_state`, never document
  fields); a grep gate proves no view state writes to the log.
