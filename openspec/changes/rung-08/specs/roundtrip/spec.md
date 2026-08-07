# Spec: rung-08 prompt → app round trip

The falsifiable claim: **a prompt becomes a whole-app document through
golem's typed proposals; a refused proposal changes no byte and names the
construct; an accepted proposal journals one gesture, folds grammar-valid,
emits deterministically, and reopens byte-identical.** This is T29's gate
test: if the raw log + FSM + seam discipline cannot hold this loop, the
rung refuses it and names `rung08_langgraph_required` — it never pre-installs.

## ADDED Requirements

### Requirement: a prompt from the corpus produces a typed whole-app proposal

A person's sentence describing a small app in the numeric IR SHALL produce
a typed whole-app proposal when the rung runs `propose` against a blank
log: the numeric IR is layout nodes, at least one field, at most one wire,
at most one motion — all three verbs, no text — and golem returns ops that
create the whole document with a grammar-valid folded state. The frozen
tape SHALL stand in when no API key is present, so the loop is
deterministic under node (golem law). A prompt the model cannot map to
typed ops SHALL be refused by name (`rung08_prose_only`) with zero bytes.

#### Scenario: corpus prompt to typed proposal

- GIVEN a person's sentence describing a small app in the numeric IR
- WHEN the rung runs `propose` against a blank log
- THEN golem returns a typed proposal — ops that create the whole document
- AND the folded state is grammar-valid

#### Scenario: a prompt the model cannot map is refused

- GIVEN a prompt that cannot map to typed ops
- WHEN the loop proposes it
- THEN the proposal is refused `rung08_prose_only` by name
- AND zero bytes change

### Requirement: acceptance and refusal go through one validated loop

A typed proposal SHALL be validated against the current state before any
append. A refusal SHALL change zero bytes and SHALL name the construct
(the closed grammar names: `orphan_node`, `wrong_arity`,
`invalid_motion_at`, `duplicate_wire`, …). An acceptance SHALL journal the
ops as ONE gesture (`w:"golem"`, mark_open..mark_close — the mvp law: a
tree enters the log whole or not at all); the folded state SHALL pass
`validateState`; and the DAG SHALL hold undo/redo across the accept. A
refusal SHALL be a named step outcome, never a journey failure — the loop
continues and the record keeps the count.

#### Scenario: refuse

- GIVEN a typed proposal that violates the grammar
- WHEN the loop validates it against the current state
- THEN zero bytes change
- AND the refusal names the construct

#### Scenario: accept

- GIVEN a typed proposal that passes validation
- WHEN the loop accepts it
- THEN the ops journal as one gesture — a tree enters the log whole or not at all
- AND the folded state passes `validateState`
- AND undo/redo hold across the accept (DAG, not a stack)

### Requirement: emit is deterministic and reopen is byte-identical

`emitReactFiles` over the accepted document SHALL be deterministic
(identical state → identical bytes) and SHALL carry the document's layout,
wire, and motion projections. A reload SHALL replay the log
byte-identically with a clean boot (T23 — a refused replay never kills the
boot), and the emitted artifact SHALL reopen to the same folded state it
shipped from.

#### Scenario: deterministic emit

- GIVEN the accepted document
- WHEN `emitReactFiles` runs twice
- THEN identical state produces identical bytes
- AND the emitted app carries the layout, wire, and motion projections

#### Scenario: reload and reopen

- GIVEN an emitted artifact
- WHEN the log is reloaded
- THEN the replay is byte-identical and the boot is clean
- AND the artifact reopens to the same folded state it shipped from

### Requirement: the round trip closes as the gate

The round trip SHALL close on its gate list: (1) a prompt from the corpus
produces a whole-app typed proposal; (2) refusing it changes zero bytes and
names the construct; (3) accepting it journals one gesture and the fold
passes the grammar gate; (4) emit is deterministic and the emitted app
runs; (5) reload replays byte-identically, boot clean; (6) undo/redo
survive the accept (DAG, not a stack).

#### Scenario: the gate list holds

- GIVEN the corpus prompt set and the rung runtime
- WHEN the round trip runs start to finish
- THEN every gate item passes in order
- AND the refusal and replay laws hold throughout

### Requirement: refusals are named, never guessed

Every refused act SHALL append zero bytes and SHALL name the construct. The
refusal table SHALL be fixed, not guessed:

| Construct | Refusal |
|---|---|
| Model output that is not typed ops | `rung08_prose_only` |
| The loop tries to accept a partial app | `rung08_partial_accept` |
| The discipline cannot hold the loop | `rung08_langgraph_required` (T29 gate opens — never pre-installed) |
| A proposal violating the grammar | the closed names: `orphan_node`, `wrong_arity`, `invalid_motion_at`, `duplicate_wire`, … |
| A replay that cannot fold | `replay_refused` (T23 boot law) |

#### Scenario: a refused act is named and byte-neutral

- GIVEN a refused act
- THEN the refusal names the construct
- AND zero bytes are appended
