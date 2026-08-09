# Spec: treatment-workbench

The falsifiable claim: **a frontend designer can move from rough direction to an
IR-backed handoff without translating the document into a second model.**

## ADDED Requirements

### Requirement: phases are a view over one document

The treatment workbench SHALL expose exactly four phases: `frame`, `explore`, `resolve`,
and `handoff`. Each phase SHALL retain the active canonical head and selected IR path.
Changing phase or selecting a treatment SHALL append zero document events.

#### Scenario: navigate phases

- GIVEN an active head and selected path
- WHEN the user moves from Frame to Explore to Resolve to Handoff
- THEN the head and selected path remain unchanged
- AND the document event count remains unchanged

### Requirement: treatments carry structural provenance

Each treatment SHALL include a stable id, title, rationale, IR path, status, and evidence.
Statuses SHALL be `proposed`, `accepted`, `rejected`, or `unresolved`. A treatment without
an IR path SHALL be `unresolved` and SHALL NOT be accepted.

#### Scenario: unresolved treatment is visible

- GIVEN a treatment with no valid IR path
- WHEN the board renders
- THEN it shows `unresolved` and a repair instruction
- AND accepting it appends zero document events

### Requirement: accepted treatments use the existing append seam

Accepting a valid treatment SHALL dispatch one existing typed document intent through the
normal validation and append path. It SHALL be undoable and visible in the canvas,
representations, and inspector from the resulting folded state.

#### Scenario: resolve one treatment

- GIVEN a proposed treatment with a valid path and typed edit
- WHEN the user accepts it
- THEN exactly one human document event is appended
- AND the treatment status becomes `accepted`
- AND undo restores the prior head

### Requirement: handoff is a projection

The handoff packet SHALL be derived from the current folded document and treatment board.
It SHALL include the head fingerprint, selected path, accepted decisions, open refusals,
event count, and explicit `NOT PROVEN` claims. It SHALL never become a second source of
truth.

#### Scenario: build handoff packet

- GIVEN a resolved treatment board and canonical folded state
- WHEN the user opens Handoff
- THEN the packet reports the same head fingerprint as the document
- AND unresolved treatments and visual-review limits remain visible

### Requirement: phase advance is gated

The workbench SHALL refuse phase advancement when the current phase has a required unresolved
condition. The refusal SHALL name the rule and affected treatment id, and SHALL append zero
document events.

#### Scenario: blocked advance

- GIVEN an unresolved treatment required by Explore
- WHEN the user advances to Resolve
- THEN the board remains in Explore
- AND the refusal names the treatment and rule
- AND the document remains byte-neutral

### Requirement: responsive layout is deterministic

The phase rail, treatment board, inspector, and primary document action SHALL remain reachable
at 320px, 768px, and 1440px using existing tokens. At narrow widths, the inspector SHALL
stack below the board or collapse by a named rule; it SHALL not clip silently.

#### Scenario: narrow handoff

- GIVEN a 320px viewport
- WHEN Handoff is active
- THEN the packet action remains reachable
- AND the inspector uses the named stacked layout
