# ledger Specification

## Purpose

The append-only event core: typed events, coalescing into reversible ops, a version DAG
that makes undo/redo/branch reads rather than structures, canonical byte-stable
serialization, and a timing read that is analysis-grade without being
correctness-relevant.

## ADDED Requirements

### Requirement: Events are append-only and monotonically sequenced

Every mutation SHALL be an `Event` appended to a log that is never rewritten in place.
Each `Event` SHALL carry `seq: u64` (strictly increasing by 1 from 0), `t: u64`
(injected wall-clock milliseconds), `w: Writer` (`human` | `golem` | `import`), and a
typed payload. No API SHALL exist that deletes, reorders, or edits a recorded event.

#### Scenario: Sequence is dense and monotonic
- **GIVEN** an empty log
- **WHEN** 1000 events are appended through any mix of writers
- **THEN** their `seq` values read `0..999` with no gap and no repeat

#### Scenario: No mutation API exists
- **GIVEN** the crate's public surface
- **THEN** no function removes, replaces, or reorders an appended event; the only write
  is `append`

### Requirement: The fold never reads wall time

`fold(events) -> State` SHALL depend only on `seq`, `w`, `kind`, and payload. The `t`
field SHALL NOT influence the resulting state.

#### Scenario: Timestamps do not affect state
- **GIVEN** a log of N events
- **WHEN** every `t` is replaced with an arbitrary different value and the log is
  re-folded
- **THEN** the resulting state is byte-identical to the original fold

#### Scenario: Replay is deterministic from genesis
- **GIVEN** a serialized log
- **WHEN** it is folded 100 times, in native Rust and in WASM
- **THEN** all 201 resulting states serialize byte-identically

### Requirement: Coalescing produces one op per gesture

Contiguous events SHALL coalesce into one `Op` when they share a writer, share a path,
and are separated by less than 12ms. A `Mark` event SHALL be the only coalescing break.
A gesture (pointer-down → N moves → pointer-up) SHALL produce exactly one `Op` carrying
the final value.

#### Scenario: A drag is one reversible op
- **GIVEN** a pointer-down at (100,100), 30 pointer-moves, and a pointer-up at (148,172)
- **WHEN** the gesture completes
- **THEN** the log holds 32 pointer events and 2 marks, and coalescing yields exactly
  one `Op` whose patch reads `old: {x:100,y:100}`, `new: {x:148,y:172}`

#### Scenario: Deliberate keystrokes do not merge
- **GIVEN** two writes to the same path separated by 200ms with no mark between
- **THEN** coalescing yields two ops

#### Scenario: A programmatic op needs no mark
- **GIVEN** a `golem`-written change producing one payload event and no marks
- **THEN** coalescing yields one `Op` and consumes no mark events

### Requirement: Ops are invertible

Every `Op` produced by coalescing SHALL invert against every reachable
`State`: `applyOp(applyOp(s, op), invert(op))` equals `s`, and
`invert(invert(op))` equals `op`.

#### Scenario: Round-trip identity holds under property test
- **GIVEN** 10,000 generated (state, op) pairs
- **THEN** apply-then-invert returns the original state in every case

### Requirement: History is a version DAG, not a stack

Undo SHALL be `applyOp(state, invert(op))` with the head moved to the current version's
parent. Redo SHALL re-apply the original op. Editing from a non-leaf head SHALL create a
sibling version, leaving the abandoned branch intact and reachable. No mutable array,
list, or stack of undo entries SHALL exist anywhere in the tree.

#### Scenario: Undo restores prior state
- **GIVEN** versions A → B, head at B
- **WHEN** undo runs once
- **THEN** the folded state equals `state(A)`, the head is A, and the event log is
  unchanged

#### Scenario: Edit after undo creates a sibling
- **GIVEN** A → B → C with head at C, then two undos (head at A)
- **WHEN** a new op commits
- **THEN** sibling D exists with parent A, B and C are untouched and still reachable,
  and the head is D

#### Scenario: Redo is impossible after a fork
- **GIVEN** A → B, undone to A, then a new edit creating sibling C
- **WHEN** redo runs
- **THEN** nothing changes — B is not a child of C

#### Scenario: The stack does not exist
- **GIVEN** the source tree
- **THEN** grep finds no history stack; undo/redo tests pass using DAG walks alone

### Requirement: History is unbounded

No configuration, constant, or eviction path SHALL cap the number of retained versions
or events. Capacity is bounded only by disk.

#### Scenario: Ten thousand undos
- **GIVEN** 10,000 committed ops
- **WHEN** undo runs 10,000 times
- **THEN** the head reaches genesis and the folded state equals the genesis state

### Requirement: Serialization is canonical and byte-stable

The log SHALL serialize to RFC 8785-style canonical JSON: sorted keys, no insignificant
whitespace, integers only. Round-tripping SHALL be byte-identical.

#### Scenario: Round-trip byte identity
- **GIVEN** any log
- **WHEN** it is serialized, parsed, and serialized again
- **THEN** the two byte strings are identical

#### Scenario: Floats are refused
- **GIVEN** an attempt to record a non-integer numeric payload
- **THEN** it is rejected at the type boundary and never reaches the log

### Requirement: Timing is a pure query over the log

The crate SHALL expose a read-only analysis API answering, from `t` and `seq` alone:
per-op wall duration, gesture duration, events-per-op, inter-op interval, and a
per-writer breakdown. No timing instrumentation SHALL exist outside this query.

#### Scenario: Gesture duration is derived, not recorded
- **GIVEN** a gesture whose opening mark has `t: 1000` and closing mark has `t: 1240`
- **THEN** the analysis API reports its duration as 240ms, and no duration field is
  stored on any event

#### Scenario: Analysis does not perturb the fold
- **GIVEN** a log
- **WHEN** every analysis query is run against it
- **THEN** the folded state is unchanged and no event is appended

### Requirement: Capacity supports 60Hz replay

Folding 36,000 events (60Hz for ten minutes) SHALL complete in under 6 seconds on the
development machine, in both native and WASM builds.

#### Scenario: Capacity gate
- **GIVEN** a synthetic 36,000-event log
- **WHEN** `verify.sh` runs the capacity check
- **THEN** both builds fold it in under 6s, and the gate prints the measured time

### Requirement: Gates print what they did not prove

Every gate SHALL emit an explicit `NOT PROVEN` line for each claim adjacent to it that
the gate did not test.

#### Scenario: Structural sharing is named as unproven
- **GIVEN** the fold gate passing without a structural-sharing implementation
- **THEN** its output includes `structural sharing NOT PROVEN`
