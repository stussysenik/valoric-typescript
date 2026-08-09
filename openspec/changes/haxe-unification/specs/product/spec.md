# Haxe Unification Product Contract

## ADDED Requirements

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

### Requirement: one command and locator contract across seams
The native Haxe surface, browser surface, CLI, tests, and agents SHALL read one command
registry and one set of stable component paths — the same command names, chords, and
menu placement; the same node order and relationship edges on the same document.
Unknown commands and unknown paths SHALL refuse by name before dispatch or append. A
second command list, a second path scheme, or a second edge read is a second source of
truth and is refused; the registry's name column is the CLI vocabulary.

#### Scenario: native and web read the same contract
- **WHEN** the pin's pure `Shell.table(BNone)` and the TypeScript registry are read, and both seams read the same shared document
- **THEN** the registry rows, the stable paths, and the relationship edges SHALL be byte-identical across the seams, the ⌘K doorway SHALL be the `Commands` row, and unknown commands and unknown paths SHALL refuse by name before anything appends

### Requirement: the ownership map is the migration contract
The unified repository SHALL carry a source-to-destination ownership map naming the Haxe
GUI, native host, Rust kernel, TypeScript adapters, and Inertia output, and no Haxe,
Rust, or TypeScript file SHALL move without a row naming its source commit, destination
path, owner, and gate.

#### Scenario: a subsystem is proposed for migration
- **WHEN** a subsystem is proposed to move into the unified repository
- **THEN** the map SHALL gain an entry naming its source repository, source commit, destination path, owner, and gate before any file moves

### Requirement: history crosses with the files
The Haxe GUI SHALL enter the unified repository with history preserved by a subtree
merge from the pinned `sibling/valoric` submodule, and any file moved without history
SHALL record its source commit mapping in the migration packet.

#### Scenario: the Haxe GUI is merged in
- **WHEN** the Haxe GUI is brought into the unified repository
- **THEN** the git history SHALL be preserved by a subtree merge from `sibling/valoric`, and the packet SHALL name the source commit of the pinned snapshot

### Requirement: the design system is authored once in the workbench
The design system SHALL be authored in one place — the Haxe workbench's `ds/tokens.json` —
and every surface (Rust kernel, TypeScript web seam, native host) SHALL consume the same
tokens. A surface that defines its own token set is a second design system and is refused.

#### Scenario: a surface carries its own colors
- **WHEN** a task adds a color, size, radius, or motion value outside the workbench token file
- **THEN** the task SHALL consume the canonical token or record a named, gated token addition in the workbench; the value SHALL not live only in that surface

## Source-to-Destination Ownership Map

Each row names where a subsystem lives today, where it lands in the unified repository,
who owns it, and the gate that proves it. The Haxe GUI source is pinned in this
repository as the snapshot submodule `sibling/valoric` — its gitlink IS the source
commit. The live `~/Desktop/valoric` workbench remains active and authoritative; the
pin is a deliberately re-advanced snapshot, and the native slice (1.3) probes the
pinned snapshot, never a moving path.

| Subsystem | Source (today) | Destination (unified repo) | Owner | Gate |
|---|---|---|---|---|
| Haxe GUI | `sibling/valoric/ui/` (pinned submodule) | `gui/` | GUI layer | `sibling/valoric/mac/verify_mac.sh` |
| Native host | `sibling/valoric/mac/{run.sh,Host.m}` | `gui/mac/` | GUI layer | `verify_mac.sh` (shipped-artifact) |
| Rust kernel | `core/` (this repo) | `core/` | Kernel layer | `cargo test -p valoric-core` + clippy |
| TypeScript adapters | `ts/` (this repo) | `ts/` | Adapters layer | `pnpm check` |
| Inertia output | generated by kernel + adapter emit | `dist/` | Kernel + Adapters | determinism fingerprint (native == wasm32) |
