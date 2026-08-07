# expr Specification

## Purpose

Expression trees stored in the document as ordinary data, and a pure total evaluator over
them. The intermediate representation the emit targets project from.

## ADDED Requirements

### Requirement: An expression is document data

An expression tree SHALL be stored as paths and fields in the same generic state the
fold produces. No new event `Kind` SHALL be introduced, and the canonical format SHALL
NOT change.

#### Scenario: A v0.1.0 log still parses
- **GIVEN** a log written before this change
- **WHEN** it is parsed and folded by the version that includes this change
- **THEN** the folded state is byte-identical to what the earlier version produced

#### Scenario: An expression round-trips
- **GIVEN** a document containing a nested expression tree
- **WHEN** it is serialized and re-parsed
- **THEN** the bytes are identical and the tree is structurally identical

### Requirement: The node set is closed

The node kinds SHALL be exactly `Lit`, `Ref`, `Call`, and `Clock`. The operator set for
`Call` SHALL be exactly `add`, `sub`, `mul`, `div`, `min`, `max`, `lerp`.

#### Scenario: An unknown node kind is a named error
- **GIVEN** a tree containing an unrecognized node kind
- **WHEN** it is evaluated
- **THEN** a named error is returned identifying the offending path, and no panic occurs

### Requirement: Evaluation is pure, total, and deterministic

`eval(state, expr, clock) -> Result<i64, EvalError>` SHALL read only its arguments. It
SHALL NOT read a wall clock, perform I/O, or panic on any input.

#### Scenario: Determinism across legs
- **GIVEN** a document containing expressions
- **WHEN** it is evaluated in native Rust and in wasm32 with the same clock value
- **THEN** every result is identical, pinned as a hash both legs assert

#### Scenario: A cycle terminates with a named error
- **GIVEN** `a.x = Ref(b.x)` and `b.x = Ref(a.x)`
- **WHEN** either is evaluated
- **THEN** evaluation halts at the depth bound and returns a named cycle error

#### Scenario: Division truncates toward zero
- **GIVEN** `Call(div, [Lit(-7), Lit(2)])`
- **WHEN** it is evaluated
- **THEN** the result is `-3`, and `DOCS/FORMAT.md` states this rule

### Requirement: The clock is supplied, never read

`Clock` SHALL evaluate to the clock value passed into `eval` by the caller. The core
SHALL contain no call to a system time function.

#### Scenario: The core never reads time
- **GIVEN** every file under `core/src/`
- **THEN** none of them calls a system clock, and the surface test asserts this

#### Scenario: The same document at two clock values
- **GIVEN** a motion expression and clock values `0` and `1000`
- **WHEN** each is evaluated
- **THEN** results differ, and re-evaluating at `0` reproduces the first result exactly

### Requirement: Wires and motion are re-read as expressions without a break

A wire written at v0.3.0 SHALL evaluate as a `Ref`, and a motion description written at
v0.3.0 SHALL evaluate as a `lerp` over `Clock`, with no migration and no rewrite of the
stored data.

#### Scenario: A v0.3.0 wire now propagates
- **GIVEN** a v0.3.0 document with a wire from `a.x` to `b.x` and `a.x = 100`
- **WHEN** the document is evaluated
- **THEN** `b.x` evaluates to `100`, and the stored bytes are unchanged from v0.3.0

### Requirement: Evaluation does not slow the fold

`fold` SHALL remain unchanged by this release. Evaluation SHALL be a second pass over
the folded state.

#### Scenario: The capacity bound survives
- **GIVEN** the 36,000-event synthetic log from `ledger` §9
- **WHEN** it is folded
- **THEN** the measured time is within the same bound the previous release printed, and
  the gate prints both numbers
