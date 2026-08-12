# Spec: long-horizon goal

The falsifiable claim: **a frontend developer can complete one small interface from
brief or import to editable, understandable, selected output and deterministic publish
without leaving the document workbench.**

## ADDED Requirements

### Requirement: the horizon is a sequenced set of executable changes

The horizon SHALL name its child changes, dependency order, user outcome, approval
boundary, and falsifiable gate. A child change SHALL not be considered complete because
its proposal exists; it requires its own spec, tasks, and green headless gate.

#### Scenario: a child enters the queue

- GIVEN a proposed child change under this horizon
- WHEN it is scheduled for implementation
- THEN its proposal names the user and strongest objection
- AND its spec contains GIVEN/WHEN/THEN scenarios
- AND its tasks name an owner, touched paths, and exact `Verify:` commands
- AND its dependency predecessors are either closed or explicitly marked blocking

### Requirement: the public loop remains one document

The launch demo, representation workbench, and output selector SHALL read the same
canonical document head. Preview, inspection, generation, selection, publish, reopen,
undo, and refusal reporting SHALL not maintain a second document model.

#### Scenario: edit and output selection cross projections

- GIVEN one open project head
- WHEN a user edits a node and selects an output target
- THEN the edit is one typed event on the canonical log
- AND every projection reads the new folded state
- AND target selection changes only the projection configuration
- AND reopening the project restores the same head and selection

### Requirement: launch readiness is an evidence packet

The horizon SHALL produce a launch packet containing the tested user journey, artifact
identity, deterministic publish fingerprint, refusal list, cost boundary, known gaps, and
one human review request. The packet SHALL distinguish mechanical evidence from visual
and product judgments.

#### Scenario: launch packet is generated

- GIVEN the canonical demo journey has passed its headless gates
- WHEN the launch packet is built twice
- THEN its artifact identity and mechanical evidence are deterministic
- AND it names every `NOT PROVEN` claim
- AND it does not claim visual approval or market validation

### Requirement: target breadth is earned by a common contract

Every output target SHALL be a registry entry with a fixture, capability contract,
deterministic emitter, named unsupported constructs, and a test that the core remains
target-blind. A target without those artifacts SHALL remain research-only.

#### Scenario: an output target is proposed

- GIVEN a new JavaScript or TypeScript output target
- WHEN it is added to the registry
- THEN its fixture folds to grammar-valid state
- AND its output is deterministic for identical input
- AND unsupported input is refused by stable name
- AND no target name is added to canonical core algebra

### Requirement: the goal is falsified by no useful return

The horizon SHALL treat a completed internal demo without a repeated user value event as
infrastructure progress, not product validation. The first patient experiment SHALL
measure completion, time to first meaningful edit, output choice, publish success, return
or repeat use, and human rejection reasons.

#### Scenario: a user completes the demo

- GIVEN a named user and a frozen brief or import fixture
- WHEN the user completes the launch loop twice
- THEN the report records the user-visible artifact and the selected output
- AND the second run is compared with the first
- AND missing human, payment, or retention evidence remains `NOT PROVEN`
