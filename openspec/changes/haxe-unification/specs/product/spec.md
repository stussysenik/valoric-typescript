# Haxe Unification Product Contract

## ADDED Requirements

## Requirements

### Requirement: one product has one canonical GUI
The system SHALL identify the Haxe workbench as the canonical GUI direction and SHALL
keep TypeScript GUI work as adapter or migration support until the Haxe migration closes.

#### Scenario: surface ownership is unambiguous
- **WHEN** a task changes canvas, inspector, graph, motion, typography, or command-palette behavior
- **THEN** the task SHALL name the Haxe owner and SHALL not introduce a competing canonical GUI model

### Requirement: the document model remains shared
The native Haxe surface, browser surface, CLI, agents, and generated targets SHALL read
the same canonical Rust document contract and SHALL not maintain parallel business state.

#### Scenario: native and web read one document
- **WHEN** a document is opened in native and web hosts
- **THEN** both SHALL fold the same canonical event bytes and expose the same stable paths

### Requirement: migration preserves provenance
The migration SHALL preserve source history or record an explicit source commit mapping
before moving Haxe, Rust, or TypeScript files into a unified repository.

#### Scenario: a file crosses the repository boundary
- **WHEN** a source file is moved or imported
- **THEN** the migration record SHALL identify its source repository, source commit, destination path, and owner

### Requirement: experimental runtimes stay gated
MoonBit, Nim, Gleam, Elixir, Phoenix, Ruby, and Lua SHALL remain outside the production
artifact unless a named boundary, falsifiable benefit, owner, rollback, and gate exist.

#### Scenario: a new language is proposed
- **WHEN** a proposal names a new runtime language
- **THEN** the proposal SHALL include a boundary and a deterministic verification command before implementation

### Requirement: ordinary creation is direct
The workbench SHALL make component creation, relationship inspection, property editing,
undo, keyboard command search, and local publish available without raw IR editing.

#### Scenario: first-time builder completes a local cycle
- **WHEN** a new user creates a component, connects it, changes layout, undoes it, and publishes offline
- **THEN** the workbench SHALL complete the cycle without requiring documentation or network access
