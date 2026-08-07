# Spec: rung-09 constraint-layout round trip

The falsifiable claim (proposal, APP-LADDER rung 09): **a document declares
constraints over its boxes — equal, proportional, min/max (the ladder's
closed set); every projection of it — the face at any size, the emitted app,
the published artifact — solves the same layout deterministically (same
document + same projection size = same solved geometry, every time); a
constraint outside the closed set, or a system with no solution, is refused
by name with zero bytes; and the log carries constraint events only — solved
geometry is derived, never stored (T30).**

## ADDED Requirements

### Requirement: the constraint document folds grammar-valid

A blank log SHALL fold, when the rung's document builds, to a state that
passes the grammar gate and reads as one root (`rung09`) and boxes
(`rung09/box/1..N`), each carrying either fixed coordinates (valid document
data, T14) or constraint declarations — the closed set `equal`,
`proportional`, `min`/`max` — as ordinary integer fields on the boxes. A
constraint SHALL be document data with no new event kind: the same
`set`/`remove` verbs a point-verb edit uses, through the same gesture law
(one gesture, mark_open..mark_close). The closed set SHALL be pinned in the
grammar's token list: a kind the solver does not know — a spring, a physics
joint, a tween-as-constraint — SHALL be refused by name
(`rung09_constraint_kind`) and byte-neutral. A constraint SHALL name boxes,
not tokens: the theme node's spacing tokens (design-system, lane 03) are
out of scope for the rung; wiring them is a later slice (proposal open
question 4, confidence 0.9).

#### Scenario: the document builds with constraints as ordinary fields

- GIVEN a blank log
- WHEN the rung's document builds
- THEN the folded state passes the grammar gate
- AND it reads as one root and boxes carrying fixed coordinates or constraint declarations
- AND constraint events use the same `set`/`remove` verbs and gesture law as point-verb edits

#### Scenario: a kind outside the closed set is refused

- GIVEN a constraint kind the solver does not know — a spring, a physics joint, a tween-as-constraint
- WHEN the document folds
- THEN the kind is refused `rung09_constraint_kind` by name
- AND zero bytes change

### Requirement: the cold solver returns deterministic integer geometry

A projection asking for the layout at a size SHALL receive solved integer
geometry for every box, read through the typed seam and returned
deterministically: the same document at the same projection size SHALL
solve to the same geometry twice, byte-identical. The solver SHALL be cold
(VISION-A4): it reads and returns; it never journals, never mutates, and
holds no parallel document or hidden layout tree — a solver-driven write
would be the mutation the cold/hot law forbids. Different projection sizes
(phone/tablet/desktop, T14) SHALL solve to different geometry from the same
document — responsive by construction; a "responsive pass" is a second
drawing of the document, refused (`rung09_solved_geometry` if journaled).
Solved geometry SHALL be derived, never stored: the log carries constraint
events only; a write of resolved x/y/w/h as events SHALL be refused by
name. The solver SHALL answer in integers — no floats in the document model
(constructive modeling): coordinates and constraints are i64-only.

#### Scenario: the same size solves to the same geometry twice

- GIVEN a folded state carrying constraints
- WHEN a projection asks for the layout at a size, twice
- THEN the solver returns solved integer geometry for every box
- AND the two solves are byte-identical

#### Scenario: responsive by construction

- GIVEN the same constraint document
- WHEN phone, tablet, and desktop sizes ask for the layout
- THEN each size solves to its own geometry
- AND a journaled "responsive pass" is refused `rung09_solved_geometry`

### Requirement: the round trip closes on the gate list

The round trip SHALL close on its gate list: (1) the document folds
grammar-valid and the constraint set is closed and pinned; (2) the solve is
deterministic — same document + same projection size → same geometry twice,
byte-identical (proven twice); (3) phone/tablet/desktop sizes solve to
different geometry from the same document (T14); (4) a kind outside the
closed set is refused by name and byte-neutral; (5) an unsolvable system is
refused by name and the document still replays; (6) the log carries
constraint events and no derived geometry; (7) a reload replays
byte-identically and boots clean (T23 — a refused replay never kills the
boot); (8) the emitted app's CSS is a projection of the solved geometry
(T30), never the definition — determinism belongs to the solve, not to the
browser.

#### Scenario: the gate list holds

- GIVEN the rung document and the cold solver
- WHEN the round trip runs start to finish
- THEN every gate item passes in order
- AND the refusal and replay laws hold throughout

### Requirement: the emit projects the solved geometry

`emitReactFiles` over a state carrying constraints SHALL render the solved
geometry at its projection size deterministically (identical state →
identical bytes), and the CSS it ships SHALL be derived from the solve,
never authored as a second layout definition. The emitted app SHALL hold no
hidden layout tree.

#### Scenario: the emitted app renders the solve

- GIVEN a state carrying constraints
- WHEN `emitReactFiles` runs
- THEN the emitted app renders the solved geometry at its projection size deterministically
- AND the shipped CSS is derived from the solve
- AND the emitted app holds no hidden layout tree

### Requirement: refusals are named, never guessed

Every refused act SHALL append zero bytes, SHALL name the construct, and
SHALL keep the document valid and replayable; the projection SHALL report
the refusal — the log never silently drops a constraint. The refusal table
SHALL be fixed, not guessed:

| Construct | Refusal |
|---|---|
| A constraint kind outside the closed set | `rung09_constraint_kind` |
| Solved/resolved geometry journaled as events | `rung09_solved_geometry` |
| A projection with no solution (over-constrained system) | `rung09_layout_unsolvable` |
| An animated constraint (motion stays the closed easing set) | `rung09_physics` |
| A constraint pointing at a missing box | `rung09_orphan_constraint` |
| A constraint on a box that is itself a constraint node | `rung09_constraint_on_constraint` |
| An under-determined system with no named default | `rung09_underdetermined` |
| Unregistered emit target | `unregistered_source` (registry law) |

#### Scenario: a refused constraint is named and the document still replays

- GIVEN a refused constraint act
- THEN the refusal names the construct
- AND zero bytes are appended
- AND the document stays valid and replayable

### Requirement: open questions ride as recommendations

Open questions SHALL ride as recommendations in `proposal.md` — the
solver's home (core Rust, recommendation 0.8), the rung's closed set (the
ladder's three kinds, 0.8), under-determined systems (named defaults, 0.7),
and theme-token wiring (out of scope, 0.9) — and the spec SHALL freeze the
contract without pre-judging the implementation lane.

#### Scenario: the contract is frozen without pre-judgment

- GIVEN the open questions recorded in `proposal.md`
- WHEN the build lane starts
- THEN the contract is fixed and the implementation lane is free to choose
