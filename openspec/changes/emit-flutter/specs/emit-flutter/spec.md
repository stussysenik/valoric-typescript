# emit-flutter Specification

## Purpose

A second emit target with a different widget model, a different layout algebra, and a
different runtime — the mechanical test of whether the middle is an intermediate
representation or a React app in a trench coat.

## ADDED Requirements

### Requirement: One document drives two targets

The same document, unchanged, SHALL emit both a React application and a Flutter
application, and both SHALL render the same edits.

#### Scenario: Two emits from one document
- **GIVEN** a document edited by pointing, wiring, and describing motion
- **WHEN** it is emitted to React and to Flutter without modification between the emits
- **THEN** both applications render the same positions, the same wired values, and the
  same motion endpoints

### Requirement: The core knows neither target

No file under `core/` SHALL contain the identifiers `react`, `flutter`, `widget`, or
`jsx`, in any casing. No target-specific branch SHALL exist inside the core.

#### Scenario: The grep gate
- **GIVEN** every file under `core/`
- **THEN** none contains any of the four needles, and the test lives outside the
  directory it greps so its needles cannot self-match

#### Scenario: No shared widget layer exists
- **GIVEN** every file under `ts/adapters/`
- **THEN** the two adapters share no abstraction that either target's vocabulary appears
  in; they share only the core's generic state and expression types

### Requirement: Emit is deterministic and readable

The Flutter emit SHALL be byte-identical across runs and SHALL be ordinary Dart source.

#### Scenario: Two Flutter emits agree
- **GIVEN** a document
- **WHEN** it is emitted twice and again after a fold from genesis
- **THEN** all three outputs are byte-identical

#### Scenario: No interpreter ships in the output
- **GIVEN** the emitted Dart
- **THEN** it contains no copy of the log, no fold, and no evaluator

### Requirement: Irreconcilable differences are recorded, not patched

A conflict SHALL be written to `DOCS/DECISIONS.md` with its reason when
React's box model and Flutter's constraint model cannot both be served by
one document structure. No target-specific branch SHALL be added to the
core to hide it.

#### Scenario: A conflict becomes a decision
- **GIVEN** a document construct that cannot be expressed faithfully in both targets
- **WHEN** the emitters are run
- **THEN** the construct is named in a decision entry with a date and a reason, and
  neither emitter silently approximates it

### Requirement: The Flutter toolchain is optional to the gate

`verify.sh` SHALL always emit Dart. It SHALL build the emitted app when a Flutter
toolchain is present and SHALL print `flutter build NOT PROVEN — toolchain absent` when
it is not.

#### Scenario: An honest gate on a machine without Flutter
- **GIVEN** a machine with no Flutter toolchain
- **WHEN** `verify.sh` runs
- **THEN** the emit step passes, the build step prints its NOT PROVEN line, and the
  overall gate does not claim a green it did not earn

### Requirement: No Dart enters this repo's own source

No file under `core/`, `ts/`, or any build input SHALL be written in Dart.

#### Scenario: The language set is unchanged
- **GIVEN** the repository, excluding emitted output directories
- **THEN** it contains no `.dart` source and no Dart build dependency
