# Design System Specification

The face earns its tokens. One requirement per block; each carries a
scenario and the gate that proves it. The theme is document data — one
`theme:` node in the log, one set of tokens; surfaces consume the seam and
never invent; the user's review is the only verdict on whether the face is
designed (Face Law §9).

## ADDED Requirements

### Requirement: DESIGN.md exists and governs UI work

`DESIGN.md` SHALL exist at the repository root and SHALL be the first file
any UI task reads (GEMINI.md mandate). The token scales, component
inventory, and interaction states SHALL all be in it, so an agent never
invents a color or a state. The shell spec SHALL name it as the first read
of any UI task.

#### Scenario: a fresh agent session gets a UI task

- GIVEN a UI task assigned to a fresh agent session
- WHEN the session starts the task
- THEN the first file it reads is `DESIGN.md`
- AND the token scales, component inventory, and interaction states are all in it
- AND the agent never invents a color or a state

### Requirement: the theme is document data

The theme SHALL be document data: a `theme:` node in the log, and switching
the theme SHALL be one op — `set theme:active` — one undoable op whose
restore replays the previous theme. A second device replaying the same log
SHALL render the same theme. The theme SHALL fold from the log; theme
switch SHALL be one undoable op; and `replay(shuffle(events)) ==
replay(events)` SHALL hold with tokens present (property test).

#### Scenario: the user switches dark to light

- GIVEN the app with a theme
- WHEN the user switches from dark to light
- THEN it is one op on the log — `set theme:active`
- AND undo restores the previous theme
- AND a second device replaying the same log renders the same theme

### Requirement: the surface never hardcodes a token

The surface SHALL consume tokens through the seam and SHALL never invent a
value: no hex literal and no `px` literal outside the token seam, enforced
by a grep gate over `ts/` and emitted surfaces, with the needles living
outside the scanned files.

#### Scenario: a hardcoded literal cannot land

- GIVEN an agent edits `ts/canvas/painter.ts`
- WHEN it writes `#2b2b2b` into a fill
- THEN the commit cannot land — the grep gate fails with the file and the literal named

### Requirement: interaction states are ephemeral and named

While a gesture is in flight, the shell SHALL know its view state — hover,
selected, dragging, pressed — by name, and that knowledge SHALL never reach
the log: a crash mid-drag loses the drag state, and replay of the
journaled events SHALL produce the same document. A grep gate SHALL prove
no view-state write to the log, and a teardown test SHALL show ephemeral
state is not required to render the folded document.

#### Scenario: dragging never journals

- GIVEN a box being dragged
- WHEN the shell knows it is `dragging`
- THEN the drag state never reaches the log
- AND a crash mid-drag loses the drag state
- AND replay of the journaled events produces the same document

### Requirement: the designed review is the user's verdict

The served canvas SHALL be judged by the user against the Figma bar
(CLAUDE.md §9). The verdict — designed, or a named gap — SHALL be a
`REVIEW` line in `tasks/session.log`, never a self-certified gate. Nothing
SHALL claim the face is designed before that line exists.

#### Scenario: the verdict line gates the claim

- GIVEN the served canvas
- WHEN the user judges it against the Figma bar
- THEN the verdict is recorded as a `REVIEW` line in `tasks/session.log`
- AND no gate claims the face is designed before that line exists
