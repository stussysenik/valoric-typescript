# verbs Specification

## Purpose

Wiring and motion as two more readers of the one log, and the mechanical proof that
nothing sits between them and pointing.

## ADDED Requirements

### Requirement: All three verbs write the same event type

A wiring edit and a motion edit SHALL append the same `Set` / `MarkOpen` / `MarkClose`
events a pointing edit appends, through the same `Log::append`. No new `Kind` SHALL be
added by this change.

#### Scenario: A wire is written by the same path a drag takes
- **GIVEN** an empty document
- **WHEN** the user creates a wire in the wiring panel
- **THEN** the log contains ordinary `Set` events with `w: "human"`, and `coalesce`
  yields one reversible op

### Requirement: An edit in any verb is visible to the other two in the same fold

After any edit, all three panels SHALL render from the same `fold(events)` result. No
panel SHALL notify, subscribe to, or import another panel.

#### Scenario: The wiring panel's op is read by the canvas
- **GIVEN** the three panels mounted over one log
- **WHEN** the wiring panel commits an op
- **THEN** the canvas and the motion panel render the new state from the next fold, and
  no function call passes between the panels

#### Scenario: No bridge, no sync, no export exists
- **GIVEN** every file under `ts/` and `core/`
- **THEN** no module is named or exports a symbol matching `bridge`, `sync`, `export-to`,
  `adapter`, or `subscribe`, and no panel module imports another panel module

### Requirement: Undo crosses verbs in log order

Undo SHALL reverse the most recent op regardless of which verb wrote it.

#### Scenario: Interleaved edits undo in order
- **GIVEN** a drag, then a wiring edit, then a motion edit
- **WHEN** undo is pressed three times
- **THEN** motion, then wiring, then the drag are reversed, and the document is
  byte-identical to its starting state

### Requirement: A wire is recorded data, not an evaluated connection

At this release a wire SHALL be document data carrying its endpoints. The fold SHALL NOT
propagate a value along it.

#### Scenario: A wire does not change its target's value
- **GIVEN** a wire from `a.x` to `b.x` and `a.x = 100`, `b.x = 5`
- **WHEN** the document is folded
- **THEN** `b.x` is still `5`, and the wire is present as its own data

### Requirement: Motion is recorded data, not a running animation

A motion description SHALL be document data carrying endpoints and a duration. Nothing
in the core SHALL read a clock.

#### Scenario: Folding a motion description is time-independent
- **GIVEN** a document containing a motion description
- **WHEN** it is folded twice, seconds apart
- **THEN** the two folded states are byte-identical

### Requirement: The format does not break at v0.4.0

Every structure this change adds SHALL be expressible in the `ledger` canonical format
with no new node kind and no schema in the core.

#### Scenario: A v0.3.0 document parses with the v0.1.0 parser
- **GIVEN** a document containing wires and motion descriptions
- **WHEN** it is parsed by the serializer written at `ledger` §7
- **THEN** it round-trips byte-identically
