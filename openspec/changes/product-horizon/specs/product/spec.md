# Product Horizon Specification

## ADDED Requirements

### Requirement: one document across surfaces

The system SHALL represent Design, Logic, Motion, Code, Run, Agent, History, and
Publish as projections or typed boundary operations over one project document.

#### Scenario: edit crosses surfaces

- GIVEN a project is open in the workbench
- WHEN a user commits a property edit, graph edit, motion edit, or accepted agent proposal
- THEN one typed event is appended
- AND all visible projections derive from the new fold
- AND undo restores the prior folded state

### Requirement: invalid work is refused

The system SHALL gate human, imported, and agent-authored operations with the same
shape and graph checks before appending them.

#### Scenario: malformed proposal

- GIVEN an agent returns invalid or semantically impossible IR
- WHEN the proposal is processed
- THEN the document bytes remain unchanged
- AND the refusal includes a path and reason
- AND the event history records the refusal without pretending it was accepted

### Requirement: infinite history by default

The system SHALL retain append-only project history and expose undo, replay,
branch, diff, and time-scrub reads without a separate undo store.

#### Scenario: reopen a project

- GIVEN a project was closed after several branches and refusals
- WHEN it is reopened
- THEN the canonical log is byte-identical
- AND the current head folds to the same state
- AND the history panel can inspect prior heads

### Requirement: deterministic publish

The system SHALL produce a versioned binary artifact from a project version.

#### Scenario: publish twice

- GIVEN the same project head, runtime version, target, and assets
- WHEN publish runs twice
- THEN the artifact bytes and manifest are identical
- AND unpacking the artifact allows replay to the source state

### Requirement: bounded computation

The core evaluator SHALL terminate deterministically for every accepted graph.
Unbounded code execution SHALL be outside the canonical fold behind an explicit
capability boundary.

#### Scenario: cyclic graph

- GIVEN a graph contains a cycle beyond the allowed computation model
- WHEN it is evaluated or imported
- THEN evaluation returns a named refusal within the configured budget
- AND no browser, server, or agent process hangs

### Requirement: target-blind core

Targets and provider languages SHALL be registry entries. Core document and
algebra code SHALL not branch on React, Expo, Flutter, Svelte, Vue, Next, Haxe,
Python, Lua, GSAP, Motion, or Origami names.

#### Scenario: second target

- GIVEN a document accepted by the core
- WHEN two target adapters publish it
- THEN both consume the same canonical state
- AND target-specific behavior is confined to adapter modules
- AND the core target-blind gate remains green

### Requirement: typed resources

External database, API, and file resources SHALL be represented by typed,
versioned snapshots or explicit capabilities. The server SHALL not be the sole
source of truth for a project.

#### Scenario: offline resource replay

- GIVEN a project has a pinned resource snapshot
- WHEN the network is unavailable
- THEN the preview and tests use the snapshot
- AND the project remains replayable
- AND a refresh request is visible as an external operation rather than hidden mutation

### Requirement: responsive layout by construction

The IR SHALL represent responsive layout as typed, composable constraints rather than
requiring each shell or emitter to maintain private breakpoint rules. A supported
projection SHALL adapt to phone, tablet, and desktop containers without accidental
horizontal overflow or clipped primary content.

#### Scenario: one document at three widths

- GIVEN a document contains a responsive layout constraint
- WHEN the preview or a target adapter renders it at 320px, 768px, and 1440px
- THEN content remains readable and primary controls remain reachable
- AND the projection uses the same canonical constraint data at every width
- AND an unsatisfiable layout produces a named refusal instead of silent clipping
