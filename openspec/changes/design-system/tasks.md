# Tasks: design-system

One commit per task. One `tasks/session.log` line per commit. A task is closed only
when its gate exits 0 — never when it "looks right".

Release: **v0.2.x**, sits beside `canvas`.

## 1. DESIGN.md

- [ ] 1.1 Write `DESIGN.md`: token scales (color, type, spacing, radius, motion),
      the component inventory (canvas box, text, button, playhead, inspector field,
      wire node), and each component's named interaction states. One principle up
      top: *power lives in the document; simplicity lives in the surface.*
- [ ] 1.2 **Gate:** `DESIGN.md` exists; the canvas spec's UI task list names it as
      the first read; the inventory matches `openspec/changes/design-system/specs/`.

## 2. Theme as document data

- [ ] 2.1 A `theme:` node: parametric token maps as integer fields (packed color
      `0xRRGGBB`, px type sizes, ms durations). Closed token set; a new token is a
      decision. `set theme:active` is one op.
- [ ] 2.2 **Gate:** theme folds from the log; switch is one undoable op; the
      convergence property test runs with tokens present.

## 3. The surface consumes tokens

- [ ] 3.1 `ts/design/tokens.ts` — the token seam; canvas render/painter resolve
      tokens through it. No literal colors or sizes reach a paint call.
- [ ] 3.2 **Gate:** grep over `ts/` — no hex literal, no `px` literal outside the
      seam; needles live outside the scanned sources. `pnpm check` at zero.

## 4. Ephemeral interaction states

- [ ] 4.1 Name the shell's view states (hover, selected, dragging, pressed,
      disabled) in code; they live in `view_state`, never in document fields.
- [ ] 4.2 **Gate:** a grep gate proves no view-state write to the log; a teardown
      test shows folded rendering needs no view state.

## 5. The designed review

- [ ] 5.1 Serve the face with tokens active and hand the user the review sitting.
- [ ] 5.2 **Gate:** a `REVIEW` verdict line in `tasks/session.log` — "designed" or a
      named gap. No self-certification, no green gate pretending to be taste.
