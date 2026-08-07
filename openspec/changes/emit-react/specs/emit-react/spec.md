# emit-react Specification

## Purpose

Two adapters above the algebra: a React tree in as ops, and a running React application
out. The first proof that a codebase is a projection of the document.

## ADDED Requirements

### Requirement: The importer writes ops like everyone else

An import SHALL append events through the same `Log::append` a human gesture uses,
tagged `w: "import"`. No import path SHALL construct state directly.

#### Scenario: Undo crosses the import boundary
- **GIVEN** an empty document
- **WHEN** a React tree is imported and undo is pressed once
- **THEN** the import is reversed as a normal op and the document is byte-identical to
  genesis

#### Scenario: Imported material branches like authored material
- **GIVEN** an imported tree with three ops committed after it
- **WHEN** the head is rewound past the imported ops and an edit is made
- **THEN** a sibling version is created and the imported branch survives

### Requirement: Nothing is dropped silently

Any element, prop, or relationship the document cannot represent SHALL appear in a
refusal report naming what was refused and why.

#### Scenario: An unsupported construct is named
- **GIVEN** a React tree containing a hook-driven component
- **WHEN** it is imported
- **THEN** the refusal report names the component and the construct, and the imported
  document contains no partial or guessed representation of it

### Requirement: Emit is deterministic

The same document SHALL emit byte-identical source on every run, on every leg.

#### Scenario: Two emits agree
- **GIVEN** a document
- **WHEN** it is emitted twice, and again after a fold from genesis
- **THEN** all three outputs are byte-identical

### Requirement: The emitted application shows the edits

An edit made in any of the three verbs SHALL be visible in the emitted, running
application.

#### Scenario: The round trip
- **GIVEN** an imported React tree
- **WHEN** a box is dragged, a wire is created, a motion is described, and the document
  is emitted and built
- **THEN** the running application's rendered DOM reflects all three edits, asserted
  headlessly

### Requirement: The core does not know its target

No file under `core/` SHALL contain the identifier `react`, and no adapter SHALL be
imported by the core.

#### Scenario: The core is target-blind
- **GIVEN** every file under `core/`
- **THEN** none contains `react` in any casing, and the dependency direction runs
  adapter → core only

### Requirement: Emitted source is readable evidence

The emitted output SHALL be ordinary React source a person can read and run, not a
serialized document interpreted at runtime.

#### Scenario: No interpreter ships in the output
- **GIVEN** the emitted application
- **THEN** it contains no copy of the log, no fold, and no evaluator — the expression
  trees were evaluated at emit time into plain values and derived props
