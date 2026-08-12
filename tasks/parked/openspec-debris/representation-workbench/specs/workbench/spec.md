# Spec: representation-workbench

The falsifiable claim: **the user can move between visual intent and exact structure
without changing documents, losing history, or learning a second model.**

## ADDED Requirements

### Requirement: representations share one head

Design, Logic, Motion, Layers, Inspector, History, and Code SHALL be projections or typed
boundary operations over the active canonical head. They SHALL expose the head identity
and selected path when a path is present.

#### Scenario: switch representations

- GIVEN an active project head and selected node
- WHEN the user switches from Design to Logic to Inspector
- THEN the same head and selected path remain active
- AND no event is appended merely by switching views

### Requirement: representation edits are typed events

Each editable representation SHALL dispatch a typed intent through the existing validation
and append seam. A valid edit SHALL be undoable. An invalid edit SHALL be named and
byte-neutral.

#### Scenario: edit from Inspector

- GIVEN a selected node with a valid editable property
- WHEN the user commits a property change
- THEN one typed human event is appended
- AND Design, Logic, Motion, and Code read the resulting fold where applicable
- AND undo restores the prior head state

### Requirement: structure is inspectable without raw implementation knowledge

Layers, Inspector, and Code SHALL expose stable paths, node kinds, values, and refusal
states. Code SHALL be clearly labeled as a generated projection and SHALL not imply that
editing arbitrary emitted source is canonical in v1.

#### Scenario: unsupported projection value

- GIVEN a node value that the selected output cannot represent
- WHEN Code renders the projection
- THEN it marks the path as unsupported
- AND names the refusal or capability gap
- AND leaves the canonical document unchanged

### Requirement: history is a projection of the log

History SHALL inspect prior heads, branches, diffs, undo, and redo through the append-only
log and existing history seams. It SHALL not maintain a mutable stack parallel to the log.

#### Scenario: inspect and undo a prior head

- GIVEN two valid edits on one branch
- WHEN the user inspects the first head and invokes undo from the current head
- THEN inspection does not move the current head
- AND undo appends the documented inverse gesture
- AND reopen preserves the resulting DAG

### Requirement: the workbench is responsive by construction

The representation rail and primary controls SHALL remain reachable at 320px, 768px, and
1440px using the existing token scales and typed responsive constraints. A crowded or
unsatisfiable layout SHALL refuse or collapse by a named rule rather than clip content.

#### Scenario: phone viewport

- GIVEN the workbench is rendered at 320px
- WHEN the user opens the Inspector or History representation
- THEN the primary document action remains reachable
- AND the panel has a deterministic collapsed or stacked form
