# Spec: full-stack observability

## ADDED Requirements

### Requirement: A supported action has one inspectable trace

The system SHALL assign a deterministic test correlation id to each storyboard action and
SHALL expose the command, event count, persistence fingerprint, fold fingerprint, visible
window, and terminal outcome under that id.

#### Scenario: The direct-create loop is traceable

- **GIVEN** an empty valid document and the direct-create storyboard
- **WHEN** create, connect, layout, undo, reload, and publish run in order
- **THEN** every action has one correlation id, the log is append-only, reload folds the
  same state, and the report names the visible window for every step

#### Scenario: A refusal is traceable and writes zero bytes

- **GIVEN** an invalid command or malformed payload
- **WHEN** the command boundary rejects it
- **THEN** the report includes rule, path, correlation id, and visible refusal, and the
  canonical log and persistence bytes are unchanged

### Requirement: Persistence and database views are projections

Any database, file, or browser storage adapter SHALL derive its record from canonical
events and SHALL prove byte-stable reload and fold equality. It SHALL NOT accept a state
mutation that bypasses the event writer.

#### Scenario: Reload does not create a second history

- **GIVEN** a persisted canonical event log
- **WHEN** the app reloads and reads history, state, and publish output
- **THEN** all three are derived from the same log and their fingerprints agree with the
  pre-reload values

### Requirement: Web stress tests cover rapid interaction boundaries

The web seam SHALL have a deterministic stress test for rapid repeated actions, reload,
undo/redo, duplicate delivery, and invalid input. The test SHALL assert state and log
outcomes rather than implementation calls.

#### Scenario: Rapid valid actions remain ordered and replayable

- **GIVEN** 100 rapid valid actions on disjoint paths
- **WHEN** the seam processes them without a server round-trip
- **THEN** sequence numbers remain dense, the folded state equals replay, and persistence
  reload is byte-identical

#### Scenario: Duplicate delivery is safe

- **GIVEN** one action delivered twice with the same command id
- **WHEN** the seam retries the action
- **THEN** the accepted document outcome is applied once or the duplicate is refused by a
  named idempotency rule, with no contradictory state

### Requirement: Haxe and web share a typed GUI boundary

The Haxe GUI SHALL dispatch the same typed command vocabulary and consume the same folded
state shape as the web adapter. A GUI implementation SHALL NOT write document state
directly or define an alternate event grammar.

#### Scenario: Native and web command fixtures agree

- **GIVEN** the same command fixture and canonical event log
- **WHEN** the web adapter and Haxe adapter consume them
- **THEN** both produce the same event bytes, refusal names, and folded-state fingerprint

### Requirement: The native target is a thin WebKit projection

The macOS target SHALL contain one application target and one FlowDeck-discoverable
scheme. Its host SHALL own windowing, resource loading, menu projection, and OS logging
only. It SHALL NOT fold document state, append events, persist a second document, or
define commands unavailable to the web adapter.

#### Scenario: The native target opens the shared face

- **GIVEN** the repository's native target and generated face resources
- **WHEN** FlowDeck builds and launches the `Valoric` scheme
- **THEN** the app opens the bundled face, exposes the shared command registry, and
  reports launch/refusal diagnostics through FlowDeck-readable logs

#### Scenario: The host refuses a broken face

- **GIVEN** a bundle with a missing face or missing command registry
- **WHEN** the WebKit host finishes or fails navigation
- **THEN** it emits a named refusal and does not invent a fallback menu or document state

### Requirement: Native and web use one command envelope

The web adapter and native face SHALL dispatch the same versioned command envelope with
correlation id, window, command, arguments, and expected version. Accepted results SHALL
report canonical event bytes, persistence fingerprint, fold fingerprint, and publish
bytes. Refusals SHALL name rule and path before append and prove zero-byte change.

#### Scenario: One command crosses both transports

- **GIVEN** one command fixture and one canonical starting log
- **WHEN** the web transport and native transport dispatch it
- **THEN** both produce identical event bytes, refusal semantics, folded fingerprint, and
  publish bytes; only transport and capture paths differ

### Requirement: FlowDeck captures a native storyboard run

The native validation gate SHALL use FlowDeck for discovery, build, test, run, logs,
accessibility-tree capture, and screenshots. It SHALL write a run report keyed by the
storyboard correlation ids and SHALL never call `xcodebuild`, `xcrun`, or an invented
target.

#### Scenario: A native storyboard is inspectable

- **GIVEN** a valid FlowDeck config and a built `Valoric` target
- **WHEN** the direct-create storyboard runs in the native window
- **THEN** every step records its correlation id, command, window, screenshot path,
  accessibility-tree path, log id, event fingerprint, fold fingerprint, and outcome

#### Scenario: Missing native infrastructure is explicit

- **GIVEN** no FlowDeck config, target, or required runtime evidence
- **WHEN** the native gate runs
- **THEN** it exits non-zero with the exact named refusal and prints `NOT PROVEN` for every
  downstream native and parity leg

### Requirement: FlowDeck owns native proof

The native leg SHALL use FlowDeck for config discovery, build, test, run, UI session, and
logs. If discovery finds no Xcode workspace/project target or saved config, the gate SHALL
exit non-zero with a named `native_target_missing` refusal rather than falling back to an
Apple CLI or claiming parity.

#### Scenario: Native proof names its blind spots

- **WHEN** the FlowDeck native gate runs
- **THEN** it prints target, scheme, window captures, runtime log ids, and explicit
  `NOT PROVEN` lines for every unavailable leg
