# Spec: venue 14 — CAD/BIM viewport

The falsifiable claim (venues proposal, APP-LADDER venue 14): **a CAD
import — STEP/DWG bytes — becomes document events with every unmappable
construct a named refusal; geometry + constraint nodes are ordinary
document data (the rung-09 matrices extended, no new engine — proposal
open question 2, draft 0.7); and the viewport is a projection of the folded
state, never a parallel model.** An import writes events; an emit reads
them; the document is the only memory.

## ADDED Requirements

### Requirement: the import lane writes document events

A STEP/DWG byte stream SHALL import as ordinary events — one gesture,
mark_open..mark_close, `w:"import"` — into a document root the import lane
owns, and the folded state SHALL pass the grammar gate. The import SHALL
be deterministic: identical bytes → identical events, twice. A CAD
construct with no document node SHALL be refused by name, zero bytes
(import law unchanged — VISION-A4 §5): nothing is dropped and nothing is
guessed.

#### Scenario: deterministic import

- GIVEN a STEP/DWG byte stream
- WHEN the lane imports it twice
- THEN the two import runs produce identical events
- AND the folded state passes the grammar gate

#### Scenario: unmappable construct

- GIVEN a CAD construct with no document node
- WHEN the import runs
- THEN the construct is refused by name (`venue14_unmappable_construct`)
- AND zero document bytes are appended

### Requirement: geometry is the extended constraint matrices

Geometry and constraint nodes SHALL be ordinary document data: points,
edges, and the existing constraint matrices (rung-09's
equal/proportional/min-max) extended to the geometry the import needs —
the extension is a documented decision in this change's record, never a
silent schema drift. A geometry node outside the extended set SHALL be
refused by name; a constraint the solver cannot express SHALL be refused
by the shared `rung09_constraint_kind` law.

#### Scenario: extended matrices

- GIVEN an imported state carrying geometry and constraint nodes
- WHEN the state is folded
- THEN every geometry node is inside the extended matrix set
- AND the state passes the grammar gate

#### Scenario: geometry outside the set

- GIVEN a geometry node outside the extended matrix set
- WHEN the state is folded
- THEN the node is refused by name (`venue14_geometry_kind`)
- AND zero document bytes are appended

### Requirement: the viewport is a projection

The viewport SHALL render the folded state through the typed seam —
geometry and constraint reads, never a parallel model, never a second
engine. An edit in the viewport SHALL journal the same events a point-verb
edit uses; a mutation that is not a document event SHALL be refused by
name. A refused act SHALL append zero bytes and name the construct; the
document stays valid and replayable.

#### Scenario: viewport edit is a document event

- GIVEN the viewport renders an imported state
- WHEN a person edits in the viewport
- THEN the edit journals the same events a point-verb edit uses
- AND the document is the only memory

#### Scenario: viewport mutation refused

- GIVEN an edit that mutates outside the document events
- WHEN the edit is evaluated
- THEN the mutation is refused by name (`venue14_viewport_mutation`)
- AND zero document bytes are appended

## The refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| A CAD construct with no document node | `venue14_unmappable_construct` |
| A geometry node outside the extended matrix set | `venue14_geometry_kind` |
| An import holding a parallel model | `venue14_second_model` |
| A viewport edit that is not a document event | `venue14_viewport_mutation` |
| A constraint the solver cannot express | `rung09_constraint_kind` (shared law) |

## The round trip (the gate)

1. STEP/DWG bytes import to deterministic events; the folded state passes
   the grammar gate.
2. An unmappable construct refuses by name, byte-neutral.
3. The viewport renders the folded state; a viewport edit journals the
   same events a point-verb edit uses.
4. Each refusal above is enforced by name and byte-neutral.
5. A reload replays byte-identically and boots clean (T23).

## Precondition

Opens only after rung 12 is green (APP-LADDER). The geometry extension is
a named decision in this change's record, never a silent schema drift.
