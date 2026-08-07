# Spec: launch-loop — the journey round trip

The falsifiable claim: **a person imports or describes a page, edits the
running result, and publishes it without a handoff — and the journey is one
typed packet in which every step either proves or refuses by name.** No
bridge, no second document, no clock read anywhere in the loop.

## ADDED Requirements

### Requirement: the journey module is one typed packet

`runJourney(input)` SHALL return a `JourneyReport` whose steps are each
`{ proven: boolean, refusal: Refusal | null, detail: string }`, and whose
final `log` is canonical NDJSON, for a `JourneyInput` of a project id, a
source, a target, a store, and a supplied clock. The input's source SHALL
be either `{ kind: 'prompt', text }` (golem propose; the frozen tape when
no API key is present) or `{ kind: 'source', registryId, text, rootPath }`
(registry `importSource` dispatch). The target SHALL be a registry id with
an implemented emitter; the default and only tested target for the demo is
`react`. `runJourney` SHALL never read the wall clock; the caller supplies
`clock`. A refused step SHALL append zero bytes, name the refusal in the
report, and the journey SHALL continue to the next step. The store SHALL be
the `PersistIo` seam (`ts/persist.ts`): memory in tests, localStorage in
the demo.

#### Scenario: a prompt walks the journey

- GIVEN a prompt and a memory store with the frozen tape
- WHEN `runJourney(input)` runs
- THEN the prompt leg walks all eight steps
- AND the final log is canonical NDJSON

#### Scenario: an unregistered source refuses by name

- GIVEN a source with no registered importer
- WHEN the journey acquires it
- THEN the step refuses `unregistered_source` / `no_importer`
- AND zero bytes are appended
- AND the journey continues

### Requirement: the eight steps prove or refuse by name

The journey SHALL run its eight steps with these laws: (1) acquire — a
prompt journals the proposal's events `w:"golem"` (or the tape's); a source
journals `w:"import"` and the plan's refusals are recorded in the step
detail; (2) fold — the acquired log folds with `validateState` null and the
step records the node count; (3) preview — `emitReactFiles` emits one
deterministic file per node path and the step records the file count and
byte length; (4) edit — a human edit journals `w:"human"`, is undoable, and
the step records the path and the resulting count; (5) propose — golem
diffs the post-edit state and the typed Op is validated against the state
before anything is appended (`validateOpAgainstState`); an invalid op is
refused by name, zero bytes; (6) accept | refuse — an accepted proposal
journals `w:"golem"` and the step records the op id; a refused proposal
(invalid op, no tape entry, live API failure) changes no byte, names the
refusal, and the journey continues; (7) publish — `createPublishArtifact`
over the final log and zero assets produces identical bytes for identical
inputs (proven twice) and the step records the artifact byte length; (8)
reopen — `unpackPublishArtifact` folds to the state the journey published
from and the step records the event count.

#### Scenario: publish is byte-deterministic

- GIVEN the final log and zero assets
- WHEN `createPublishArtifact` runs twice
- THEN identical inputs produce identical bytes
- AND the step records the artifact byte length

#### Scenario: reopen folds to the published state

- GIVEN the artifact
- WHEN `unpackPublishArtifact` runs and the unpacked log folds
- THEN the folded state equals the state the journey published from
- AND the step records the event count

#### Scenario: a human edit is undoable

- GIVEN a human edit — a set on an existing node
- WHEN it journals
- THEN the event carries `w:"human"`
- AND the edit is undoable

### Requirement: the red-first gate proves the legs

The gate `ts/test-launch.ts` SHALL fail red against the missing journey
module and prove, under node with a memory store and the frozen tape: the
prompt leg (the counter prompt walks all eight steps, preview files are
deterministic, publish/reopen folds to the same state); the source leg (a
`.svelte` fixture — the registry's own fixture — walks the same journey
with `w:"import"` writes); the edit leg (the human edit journals
`w:"human"` and is undoable); the refuse leg (a refused proposal changes
zero bytes and is named); and the store leg (the journey's log survives a
save/reopen through the same `PersistIo` it wrote).

#### Scenario: the gate proves all five legs

- GIVEN the journey module landing
- WHEN the gate runs under node with a memory store and the frozen tape
- THEN the prompt, source, edit, refuse, and store legs all pass
- AND the journey's log survives a save/reopen through the same `PersistIo` it wrote

### Requirement: the served demo is the same journey, judged by the user

The built demo (`apps/launch/`) SHALL serve a prompt box that walks a real
browser through prompt → preview → publish → reopen, probed by `data-path`
in the mounted DOM. The demo SHALL emit through the same journey module the
gate tests — it holds no second model of the document — and
`apps/launch/REFUSALS.md` SHALL name every refusal the demo's journey can
hit and what zero bytes means in each case. The browser probe SHALL be
session evidence; the visual verdict SHALL stay the user's.

#### Scenario: the demo walks a real browser

- GIVEN the built demo serving
- WHEN a prompt walks prompt → preview → publish → reopen
- THEN the journey is probed by `data-path` in the mounted DOM
- AND the visual verdict stays the user's (law §9)
