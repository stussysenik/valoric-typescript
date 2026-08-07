# Spec: rung-02 interactive round trip

The falsifiable claim: **a click in the running emitted app is an event on
the document — journaled through the same typed surface, folded into the
same state, undone by the same undo, replayed by the same reload.** The
emitted app holds no shadow document.

## ADDED Requirements

### Requirement: the counter-card document folds grammar-valid

A blank log SHALL fold, when a person wires a counter card (a `button`
node, a state node carrying `count`, and a display whose value is an
expression ref over `count`) using the wire verb's typed surface, to a
state that passes the grammar gate, with the wire reading as
`wire:<button>-><count>` with `active: 1`. A wire SHALL be document data:
`wire:<from>-><to>` with `active` — the typed connect op, undoable across
the DAG (`ts/wiring/index.ts` law, unchanged). The display expression SHALL
be a pinned `expr` node over the `count` field — no new grammar.

#### Scenario: the wired card folds grammar-valid

- GIVEN a blank log
- WHEN a person wires a counter card with the wire verb's typed surface
- THEN the folded state passes the grammar gate
- AND the wire reads as `wire:<button>-><count>` with `active: 1`

### Requirement: the interactive runtime journals clicks through the append path

The emitted app running in a browser SHALL journal, when a person clicks
the wired button, one typed event — the click's effect on the document —
through the same `append` path a point-verb edit uses, gated before append.
The runtime SHALL read the document by folding the same log it appends to
— one store, one fold, one readback; there SHALL be no `useState` shadow. A
click on a node with no active wire SHALL journal nothing and name the
refusal (`rung02_unwired_click`), zero bytes. One undo SHALL restore the
pre-click state; the undo SHALL itself be a journaled `w:"human"` write
(removal law, unchanged). A reload SHALL replay the log byte-identically
with a clean boot (T23 rule — a refused replay never kills the boot).

#### Scenario: a click journals and folds agree

- GIVEN the emitted app running in a browser
- WHEN a person clicks the wired button
- THEN the runtime journals one typed event through the same `append` path a point-verb edit uses
- AND the folded state agrees with the runtime readback

#### Scenario: an unwired click refuses by name

- GIVEN a click on a node with no active wire
- THEN the click journals nothing
- AND the refusal names `rung02_unwired_click`, zero bytes

#### Scenario: undo restores the pre-click state

- GIVEN a clicked button
- WHEN undo runs once
- THEN the pre-click state is restored
- AND the undo is itself a journaled `w:"human"` write

### Requirement: the emit extension binds the click

Emitting a state that carries an active wire whose target is a button SHALL
produce a button carrying a click binding backed by the rung's runtime
module, and SHALL name its runtime import deterministically. Emit SHALL
stay deterministic: identical state → identical bytes. The runtime module
SHALL be one file per rung app (`apps/rung-02/runtime.ts`), not a second
document model.

#### Scenario: the emitted button binds the click deterministically

- GIVEN a state carrying an active wire whose target is a button
- WHEN `emitReactFiles` runs
- THEN the emitted button carries a click binding backed by the rung's runtime module
- AND the emitted file names its runtime import deterministically

### Requirement: the round trip closes as the gate

The round trip SHALL close on its gate list: (1) the document folds
grammar-valid; (2) emit is deterministic; (3) simulated clicks (node leg)
journal events and the folded state agrees with the runtime readback; (4)
undo replays to the pre-click state; (5) reload replays byte-identically;
(6) a click on an unwired node refuses by name, zero bytes.

#### Scenario: the gate list holds

- GIVEN the wired document and the emitted app
- WHEN the round trip runs start to finish
- THEN every gate item passes in order
- AND the refusal and replay laws hold throughout

### Requirement: refusals are named, never guessed

A refused act SHALL append zero bytes and SHALL name the construct. The
refusal table SHALL be fixed, not guessed:

| Construct | Refusal |
|---|---|
| Click on a node with no active wire | `rung02_unwired_click` |
| Wire from a node to itself | `self_wire` (graph law, unchanged) |
| Wire to a missing node | `orphan_wire` (graph law, unchanged) |
| Any motion/clock construct in the doc | `rung02_static` — rung 03 |
| Unregistered emit target | `unregistered_source` (registry law) |

#### Scenario: a refused act is named and byte-neutral

- GIVEN a refused act
- THEN the refusal names the construct
- AND zero bytes are appended
