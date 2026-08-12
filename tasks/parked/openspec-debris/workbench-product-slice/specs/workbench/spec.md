# Spec: workbench-product-slice

## ADDED Requirements

### Requirement: Canonical ownership is enforced

The canonical workbench SHALL be the Haxe GUI over the existing Rust/WASM
document kernel. Canvas, Inspector, Logic, Motion, Golem, themes, command
registry, accessibility, and preview composition SHALL not gain a competing
TypeScript GUI model. TypeScript SHALL remain an adapter, generated-runtime, or
browser-host seam.

#### Scenario: One document across hosts

- **WHEN** native Haxe and browser hosts open the same event bytes
- **THEN** both fold the same state and expose the same stable component paths
- **AND** neither host creates a parallel business state or path scheme

### Requirement: Web and iOS are first-class hosts

The product contract SHALL account for both a browser host and an iOS host. The
hosts MAY use platform-native composition, input, navigation, and accessibility
patterns, but SHALL share canonical Rust document bytes, stable component paths,
command names, theme token names, fixtures, and replay expectations. A web
device frame SHALL not be presented as the shipped iOS application.

#### Scenario: Same document, different host

- **WHEN** a document created on web is opened on iOS, or a document created on
  iOS is opened on web
- **THEN** both hosts fold the same bytes into the same component and
  relationship structure
- **AND** each host renders the document using its own platform surface
- **AND** no host-specific migration or second schema is required

#### Scenario: Shared first-time-builder fixture

- **WHEN** the canonical create/connect/edit/undo/publish fixture runs on web and
  iOS
- **THEN** the event sequence, stable paths, refusal names, and final folded
  state match
- **AND** screenshots and interaction details remain host-specific evidence

### Requirement: The first-time builder cycle is complete

The workbench SHALL support one uninterrupted offline cycle: create a component,
connect it to another component, change layout or content, inspect the
relationship, undo the change, and publish a local artifact. Ordinary work SHALL
not require raw IR editing or documentation.

#### Scenario: Builder completes the cycle

- **WHEN** a new user opens the starter document
- **THEN** they can create, connect, edit, undo, and publish using visible
  controls and direct manipulation
- **AND** every structural mutation is represented by an append-only event
- **AND** the published artifact reopens to the same folded state offline

### Requirement: The document carries the workbench structure

The canonical document SHALL represent component identity, parent/child
relationships, dependency/event relationships, content, layout, responsive
constraints, presentation composition, and stable paths as typed data. Layers,
Inspector, canvas, Logic, Preview, Golem, and History SHALL project this state;
they SHALL not invent disconnected display-only structures.

#### Scenario: Relationship is inspectable

- **WHEN** a button is connected to a value or action
- **THEN** the relationship appears in Layers/Logic and is selectable by stable
  path
- **AND** undo removes the relationship through the event log rather than a UI
  cleanup mutation

### Requirement: The canvas and preview are one live pair

The Design workbench SHALL show a structural canvas and a rendered application
preview together. The preview SHALL render the folded document/runtime state,
not a screenshot or hand-authored duplicate. Editing a node on the canvas or in
Inspector SHALL update the preview in the same frame.

#### Scenario: Direct edit is visible twice

- **WHEN** a user drags, resizes, or edits a selected component
- **THEN** the structural canvas and rendered preview update from the same fold
- **AND** one undo restores both views to their prior state

### Requirement: Device simulation is live and named

The preview SHALL support named Phone, Tablet, and Desktop device frames with
token-derived dimensions, bezel/radius, and labels. Each frame SHALL render the
  same live application at its logical dimensions and SHALL remain usable when
  side panels change size. This requirement is a browser/native workbench
  preview, not an assertion that an iOS runtime simulator exists inside the web
  page. The iOS host SHALL additionally be validated in an actual iOS
  simulator/device workflow when its host slice is implemented.

#### Scenario: Device presets preserve the document

- **WHEN** the user switches Desktop to Phone and back
- **THEN** frame chrome and responsive layout change
- **AND** canonical document bytes remain unchanged
- **AND** the selected node and preview content remain the same document

### Requirement: Light and dark themes are complete

The workbench SHALL provide explicit Light and Dark theme modes. Every surface,
including canvas chrome, device preview, panels, Inspector controls, Golem,
History, focus states, and refusal states SHALL resolve through the canonical
theme token seam. Theme changes SHALL not introduce a second palette or literal
surface values.

#### Scenario: Theme switch is global

- **WHEN** the user switches from Dark to Light
- **THEN** all visible workbench regions change coherently in one render
- **AND** text, borders, controls, selected states, and refusal states remain
  legible
- **AND** switching back restores the exact Dark token values

### Requirement: Golem is a real sidepanel doorway

The workbench SHALL expose Golem as a persistent, collapsible sidepanel with a
conversation, prompt input, proposal preview, accept action, reject action, and
named refusal output. Golem proposals SHALL be ordinary `w: "golem"` operations
validated and committed through the same path as human operations. The Rust
core SHALL remain unaware of providers, prompts, and API keys.

#### Scenario: Accepted proposal is ordinary history

- **WHEN** a user asks Golem to add or change a supported component
- **THEN** the sidepanel shows the proposed structural change before commit
- **AND** accepting appends a normal validated Golem operation
- **AND** one undo reverses the accepted proposal

#### Scenario: Refused proposal is byte-neutral

- **WHEN** Golem proposes an invalid or unsupported change
- **THEN** the sidepanel names the rule and path
- **AND** no partial event is appended
- **AND** the document bytes remain identical

### Requirement: History is a first-class read

The History panel SHALL show the session's operations, author/writer, stable
path, timing, accepted proposals, and refusals. Selecting a history entry SHALL
allow inspection of the corresponding folded state without mutating the current
head. Undo and redo SHALL operate on the event/DAG model, not a mutable UI stack.

#### Scenario: History explains the session

- **WHEN** the user creates, connects, edits, accepts/refuses Golem, and undoes
- **THEN** the history shows each named operation and its resulting head
- **AND** inspecting an earlier entry does not silently change the current head

### Requirement: Presentation and session state SHALL be separated
The presentation state SHALL separate document-owned layout, visibility,
responsive rules, and panel composition from session-only state. Document-owned
presentation state SHALL be serializable and replayable. Ephemeral hover,
focus, pointer, and open-menu state MAY remain session state. The boundary SHALL
be explicit in types and tests.

#### Scenario: Reload preserves authored presentation

- **WHEN** the user changes authored layout or panel composition and reloads
- **THEN** the persisted document restores it from events
- **AND** transient hover/focus state is not mistaken for document data

### Requirement: Review gates are honest and integrated

The change SHALL have deterministic kernel tests, Haxe/native workbench tests,
browser-host smoke evidence, and review captures at 320, 768, and 1440 widths.
Mechanical gates SHALL print what they prove and SHALL retain
`NOT PROVEN: visual quality` until the user reviews the served/native face.

#### Scenario: Integrated gate rejects shallow completion

- **WHEN** a surface has green unit tests but lacks the complete builder cycle,
  theme coverage, Golem sidepanel, device preview, or history evidence
- **THEN** the product gate fails by named missing capability
- **AND** individual subsystem tests SHALL not mark the workbench complete

## DEFERRED

- Actual iOS runtime simulator integration is deferred from the web preview, but
  the iOS host contract, shared fixtures, and kernel boundary are in scope.
- Multiplayer and remote relay ownership.
- Motion keyframe authoring and timeline scrubbing.
- Plugin/provider marketplace.
- Generated target breadth beyond the Haxe projection and existing adapters.
