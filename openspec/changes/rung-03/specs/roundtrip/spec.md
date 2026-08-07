# Spec: rung-03 motion round trip

The falsifiable claim: **a playhead drag or a play run in the running
emitted app is document motion — typed ops journaled through the closed
motion seam, folded into the same state, read back by the same eased
evaluation the core uses, undone by the same undo, replayed by the same
reload.** The timeline in the app is a read of the document, never a second
model.

## ADDED Requirements

### Requirement: the hero document folds with pinned motion literals

A blank log SHALL fold, when a person describes an animated hero (one
moving element, one timeline with trigger/`at`, duration, curve; one
`expr/clock` expression driving the eased value), to a state that passes
the grammar gate, with the motion reading as typed motion nodes carrying
pinned literals (curve 0..=3, `at >= 0`, `duration > 0` — the closed seam).
Every clock write SHALL carry `kind: 3` when absent (T23 boot law); a
malformed write SHALL be refused by name, zero bytes. The eased value at
any clock SHALL equal the core's `motion_value`/`evalAt` at the same clock
(FX 4096 fixed point, pinned quarter-point literals) — the closed slice's
parity law, unchanged.

#### Scenario: the hero folds grammar-valid

- GIVEN a blank log
- WHEN a person describes an animated hero
- THEN the folded state passes the grammar gate
- AND the motion reads as typed motion nodes with pinned literals

#### Scenario: a malformed clock write is refused

- GIVEN a clock write that lacks `kind: 3` when absent
- WHEN it is appended
- THEN the write is refused by name, zero bytes

### Requirement: the motion runtime journals and reads through one typed seam

The emitted app running in a browser SHALL journal, when a person presses
Play or drags the playhead, typed motion ops (trigger, duration, curve, end
— and the clock itself) through `ts/motion/index.ts`, and SHALL read the
eased value through the same typed evaluation. The frame readback SHALL be
`evalAt(state, path, clock)` — the same function the core evaluator pins;
there SHALL be no independent easing implementation in the app. A playhead
position outside the pinned set SHALL be refused by name
(`invalid_motion_at`, zero bytes) — the closed seam's law, unchanged. One
undo SHALL restore the pre-drag timeline; the undo SHALL be a journaled
`w:"human"` write. A reload SHALL replay the log byte-identically with a
clean boot (T23 — a refused replay never kills the boot).

#### Scenario: the runtime readback equals evalAt

- GIVEN the emitted app running in a browser
- WHEN a person presses Play or drags the playhead
- THEN the runtime journals typed motion ops through `ts/motion/index.ts`
- AND the frame readback equals `evalAt(state, path, clock)` at the same clock

#### Scenario: an out-of-set playhead position refuses

- GIVEN a playhead position outside the pinned set
- WHEN it is journaled
- THEN the position is refused `invalid_motion_at` by name
- AND zero bytes change

### Requirement: the emit projects the document's motion

`emitReactFiles` over a state carrying motion nodes SHALL carry the motion
projection on the emitted hero (`data-motion="start,end,duration"`, the
existing deterministic attribute) and the emitted app SHALL import the
rung's motion runtime module. Emit SHALL stay deterministic: identical
state → identical bytes. The timeline the app draws SHALL come from the
document's motion nodes — the emit may not invent a timeline the document
does not hold.

#### Scenario: the timeline matches the document

- GIVEN a state carrying motion nodes
- WHEN `emitReactFiles` runs
- THEN the emitted hero carries its motion projection
- AND the timeline the app draws matches the document's motion nodes exactly

### Requirement: the round trip closes as the gate

The round trip SHALL close on its gate list: (1) the document folds
grammar-valid; (2) emit is deterministic and the timeline matches the
document's motion nodes; (3) simulated playhead drags (node leg) journal
valid clock ops and the runtime readback equals `evalAt` at the same clock;
(4) undo replays to the pre-drag timeline; (5) reload replays
byte-identically, boot clean; (6) a refused token (out-of-set curve,
negative `at`, zero duration) changes no byte and names the refusal.

#### Scenario: the gate list holds

- GIVEN the hero document and the emitted app
- WHEN the round trip runs start to finish
- THEN every gate item passes in order
- AND the refusal and replay laws hold throughout

### Requirement: refusals are named, never guessed

A refused act SHALL append zero bytes and SHALL name the construct. The
refusal table SHALL be fixed, not guessed:

| Construct | Refusal |
|---|---|
| Curve outside 0..=3 | `invalid_motion_curve` (seam law) |
| `at < 0` or `duration <= 0` | `invalid_motion_at` (seam law) |
| Clock write without `kind: 3` | `missing_kind` (T23 boot law) |
| A motion targeting a missing node | `orphan_motion` (seam law) |
| Any wire construct in the doc | `rung03_unwired` — the hero is motion-only |
| Unregistered emit target | `unregistered_source` (registry law) |

#### Scenario: a refused act is named and byte-neutral

- GIVEN a refused act
- THEN the refusal names the construct
- AND zero bytes are appended
