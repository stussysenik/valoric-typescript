# Spec: workspace-first-use

## ADDED Requirements

### Requirement: The opening face declares GUI programming

The root route served by `pnpm dev` SHALL open directly to the Design workspace.
Its first viewport SHALL contain a named mini-app document, a structural canvas,
a live rendered preview, Layers, and Inspector. It SHALL not open with raw
fixture labels such as `box-1`, `box-2`, or `box-3`, an unexplained empty canvas,
or production/status copy unrelated to creating and editing a GUI.

#### Scenario: A new workspace is legible

- **WHEN** a new browser profile opens `/` at 1440x900
- **THEN** the user can identify the document name, the structural canvas, the
  rendered preview, Layers, and Inspector from visible labels alone
- **AND** at least one meaningful application node is selected
- **AND** the Inspector contains editable properties for that node

### Requirement: Canvas and preview are a simultaneous pair

The Design page SHALL render the structural canvas and rendered preview at the
same time. Both SHALL read the same folded document/runtime state; neither may
maintain a copied document representation. At desktop widths the pair SHALL be
visibly split with both regions usable. At narrow widths the pair SHALL stack in
document order without clipping or horizontal overflow.

#### Scenario: The pair proves shared state

- **WHEN** a selected node's label or geometry is changed through Inspector
- **THEN** the canvas representation updates
- **AND** the rendered preview updates without reload or export
- **AND** Layers, Inspector, canvas, and preview identify the same node

#### Scenario: Responsive pair

- **WHEN** the Design page is rendered at 320, 768, and 1440 CSS pixels
- **THEN** both the canvas and preview remain reachable and readable
- **AND** no primary control or preview is clipped
- **AND** no horizontal page scrollbar is required to use the pair

### Requirement: The starter is a mini-app, not a toy fixture

The initial document SHALL contain a small complete interface with a named
surface, a title, a value/display node, and an intentional action area. The
starter SHALL be deterministic and represented by normal document events, not a
special rendering shortcut. User-facing labels SHALL be plain language; raw
paths and numeric tag/kind dumps SHALL remain structural metadata, not visible
product copy.

#### Scenario: Starter survives reload

- **WHEN** the user reloads after the starter document is created
- **THEN** the same starter structure and selected node return from persistence
- **AND** its folded state is byte-equivalent to the prior state

### Requirement: Insert is a real document edit

The Design page SHALL expose one clearly labeled Insert control. Inserting a
button SHALL append valid document events through the existing edit seam, place
the node inside the starter surface, select it, and make it visible in both the
canvas and preview. Invalid insertions SHALL refuse by named rule and SHALL NOT
append partial events.

#### Scenario: Insert action button

- **WHEN** the user chooses `Button` from Insert
- **THEN** one button node appears in Layers, canvas, and preview
- **AND** the new node is selected
- **AND** the Inspector shows its editable label and geometry

### Requirement: Edit is direct and inspectable

The Inspector SHALL provide controlled editing for the selected node's label
and geometry using the existing typed edit path. A committed edit SHALL append
events, update the canvas and preview, and preserve unrelated fields. The UI
SHALL show which node is selected and SHALL not silently mutate local state.

#### Scenario: Edit button label

- **WHEN** the user changes the inserted button label to `Add one` and commits
- **THEN** `Add one` appears in Layers/Inspector context and the rendered preview
- **AND** the event log contains the edit
- **AND** Undo restores the previous label and preview

### Requirement: Wiring is a real shared behavior

The first-use flow SHALL provide a direct, comprehensible way to connect the
inserted button's action to the starter value/display. The connection SHALL be
represented by the existing typed wire/logic seam, not by a click-handler-only
exception in the preview component.

#### Scenario: Wire button to value

- **WHEN** the user connects the button action to the value increment behavior
- **THEN** the connection is visible in the Logic representation
- **AND** the document log contains the wire operation
- **AND** the preview remains live without changing canonical bytes on press

### Requirement: Preview interaction is live but not a document edit

The rendered preview SHALL execute the wired behavior. Pressing the inserted
button SHALL update the displayed value in the runtime projection. Runtime
interaction SHALL not append a structural document event. Reload SHALL restore
the document structure while runtime-only state follows the existing runtime
contract.

#### Scenario: Press the preview button

- **WHEN** the user presses `Add one` in the preview twice
- **THEN** the displayed value increases twice
- **AND** the structural event log is unchanged by those presses
- **AND** the canvas and Inspector remain structurally unchanged

### Requirement: The first frame uses the design contract

The changed workspace surface SHALL resolve colors, type, spacing, radii, and
motion from the canonical token seam. Component CSS SHALL not introduce new
hex colors, arbitrary pixel dimensions, or a second token family. The surface
SHALL retain the professional-tool visual language: clear hierarchy, deliberate
panel boundaries, a dominant working area, and legible control states.

#### Scenario: Token and state audit

- **WHEN** the workspace CSS audit runs
- **THEN** it reports zero new literal colors or unapproved dimensions in the
  changed surface
- **AND** Insert, selection, Inspector inputs, wire state, and preview button
  expose distinct rest, hover, focus, pressed, and disabled behavior where
  applicable

### Requirement: Visual review is an explicit gate

The implementation SHALL produce review evidence at 320, 768, and 1440 widths
covering the untouched starter and the completed Insert -> Edit -> Wire ->
Preview journey. Mechanical checks SHALL report facts only; they SHALL print
`NOT PROVEN: visual quality` until the user reviews the served face.

#### Scenario: Review packet is honest

- **WHEN** the review packet is generated
- **THEN** it includes the route, viewport, interaction state, and browser error
  result for each capture
- **AND** it does not claim that screenshots prove visual quality

## Deferred

- Motion editing and timeline polish.
- Full Logic-page authoring beyond the one wire required by this slice.
- Publish, sync, checkout, and multi-user collaboration.
- Haxe/native parity work.
