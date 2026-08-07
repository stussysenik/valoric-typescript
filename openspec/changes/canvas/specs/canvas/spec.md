# canvas Specification

## Purpose

The pointing verb: a surface that renders the folded document and turns pointer gestures
into reversible ops, holding no document state of its own. Also the first face this
product shows a human.

## ADDED Requirements

### Requirement: The shell holds no document state

The TypeScript surface SHALL hold no value derived from the document across a render.
Every rendered pixel SHALL be a pure function of the state returned by the core's fold.
Selection, hover, and in-flight pointer position are ephemeral view state, SHALL be
named as such, and SHALL never be read back into an op.

#### Scenario: No business logic in the shell
- **GIVEN** every file under `ts/`
- **THEN** none of them implements folding, inverting, coalescing, or op construction,
  and none writes a document field except by calling the core binding

#### Scenario: Re-rendering from state alone reproduces the surface
- **GIVEN** a document mid-session
- **WHEN** the shell is torn down and re-created from the same log
- **THEN** the rendered output is identical, with no state carried across

### Requirement: One gesture is one op

A pointer-down SHALL append `MarkOpen`, each pointer-move SHALL append a `Set`, and a
pointer-up SHALL append `MarkClose`. The resulting events SHALL coalesce to exactly one
`Op` carrying the final geometry.

#### Scenario: A long drag is one undo
- **GIVEN** a box at `(0, 0)`
- **WHEN** the user drags it through 60 intermediate positions to `(400, 300)` and
  releases
- **THEN** `coalesce` yields one op, and one undo returns the box to `(0, 0)`

#### Scenario: Two separated drags are two ops
- **GIVEN** a completed drag
- **WHEN** a second drag begins after the mark closes
- **THEN** two ops exist and two undos are required to reach the starting state

### Requirement: Undo and redo are calls into the core

⌘Z SHALL call the core's `undo` and ⇧⌘Z its `redo`. The shell SHALL NOT maintain an undo
stack, a redo stack, or any list of past states.

#### Scenario: No stack exists in the shell
- **GIVEN** every file under `ts/`
- **THEN** no array, map, or object accumulates past document states or past ops

#### Scenario: Undo after a rewound edit forks rather than erases
- **GIVEN** three ops committed and two undos performed
- **WHEN** the user drags a box
- **THEN** a sibling version is created, the undone branch still exists in the log, and
  redo along the original branch is no longer offered

### Requirement: The timing strip is a read, not instrumentation

Gesture duration, events-per-op, and inter-op interval SHALL be derived from the log by
the analysis query. No timing value SHALL be stored, and displaying them SHALL append no
event.

#### Scenario: Opening the timing strip changes nothing
- **GIVEN** a document with N events
- **WHEN** every timing query is run and the strip renders
- **THEN** the log still has N events and the folded state is byte-identical

### Requirement: Integers only, at the boundary

The shell SHALL pass integers to the core. A non-integer coordinate SHALL be rounded at
the boundary before the event is constructed, never carried as a float into a payload.

#### Scenario: A fractional pointer position cannot enter the log
- **GIVEN** a pointer event reporting `x = 12.7`
- **WHEN** the drag commits
- **THEN** the appended payload carries an integer and the log round-trips byte-identically

### Requirement: Face Law applies from this release

The surface SHALL be judged against `CLAUDE.md` §9 by the user. No agent SHALL assert
that the face is acceptable.

#### Scenario: The visual gate is a sitting
- **GIVEN** a built and served surface
- **THEN** the gate prints `face: REVIEW sitting — not self-certifiable` and exits 0 on
  the mechanical checks alone
