# Requirements: design-system

One requirement per block. Each carries a scenario and the gate that proves it.

## R1 — DESIGN.md exists and governs UI work

**Scenario:** A fresh agent session gets a UI task. The first file it reads is
`DESIGN.md` (GEMINI.md mandate); the token scales, component inventory, and
interaction states are all in it, so the agent never invents a color or a state.

**Gate:** `DESIGN.md` exists with the three required sections; the shell spec names
it as the first read of any UI task.

## R2 — the theme is document data

**Scenario:** The user switches the app from dark to light. It is one op on the log:
`set theme:active`. Undo restores the previous theme. A second device replaying the
same log renders the same theme.

**Gate:** a `theme:` node folds from the log; theme switch is one undoable op;
`replay(shuffle(events)) == replay(events)` with tokens present (property test).

## R3 — the surface never hardcodes a token

**Scenario:** An agent edits `ts/canvas/painter.ts` and writes `#2b2b2b` into a fill.
The commit cannot land: the grep gate fails with the file and the literal named.

**Gate:** grep over `ts/` and emitted surfaces: no hex literal and no `px` literal
outside the token seam. Needles live outside the scanned files.

## R4 — interaction states are ephemeral and named

**Scenario:** While dragging a box, the shell knows it is `dragging`. The knowledge
never reaches the log — a crash mid-drag loses the drag state, and replay of the
journaled events produces the same document.

**Gate:** grep gate proves no view-state write to the log; a teardown test shows
ephemeral state is not required to render the folded document.

## R5 — the designed review

**Scenario:** The served canvas is judged by the user against the Figma bar
(CLAUDE.md §9). The verdict — designed, or a named gap — is a `REVIEW` line in
`tasks/session.log`, never a self-certified gate.

**Gate:** a `REVIEW` line exists with a user verdict; nothing claims the face is
designed before that line exists.
