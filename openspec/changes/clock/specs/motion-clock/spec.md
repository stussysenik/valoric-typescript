# Spec: motion-clock

Time is a value in the document, not a service in the runtime. One cell holds it, the shell advances it, and every surface that shows motion is a read of the edges that already point at it.

## ADDED Requirements

### Requirement: A document names its clock or has none

State SHALL carry an optional clock node at path `expr/clock` with `kind: 3`. Changing the clock SHALL be a standard set operation on the clock cell.

#### Scenario: A document without a clock has none

- GIVEN a blank log
- WHEN the document folds
- THEN no clock node exists at `expr/clock`

#### Scenario: A clock cell is an ordinary set

- GIVEN a document carrying a clock
- WHEN the clock changes
- THEN it is one set operation on the clock cell at `expr/clock`

### Requirement: Time is milliseconds, injected by the caller

The clock cell SHALL hold elapsed milliseconds, advanced only by a delta the caller supplies. The core SHALL NOT read a wall clock or system timer.

#### Scenario: The caller advances the clock

- GIVEN a clock cell holding elapsed X
- WHEN the caller supplies delta D
- THEN the cell holds X + D
- AND the core never reads a wall clock or system timer

### Requirement: Play advances the clock and nothing else

`Play` transport SHALL write the clock cell only. When playing, the shell SHALL append set events to `expr/clock.value` (or `expr/clock`). Stopping SHALL leave the clock at its current value.

#### Scenario: Play moves only the clock

- GIVEN a document with a clock and motion-carrying nodes
- WHEN play runs
- THEN set events to `expr/clock.value` append
- AND no other path changes

#### Scenario: Stop holds the clock

- GIVEN a playing document
- WHEN the shell stops
- THEN the clock stays at its current value
- AND no further set events append

### Requirement: Motion-carrying is derived from the edges

A node SHALL be motion-carrying iff its properties are wired to the clock cell or it has a motion curve. The timeline SHALL draw one track row per motion-carrying node.

#### Scenario: A clock-wired node gets a track

- GIVEN a node whose property is wired to the clock cell
- WHEN the timeline renders
- THEN it draws one track row for the node
- AND a node with no clock wire and no motion curve draws no row
