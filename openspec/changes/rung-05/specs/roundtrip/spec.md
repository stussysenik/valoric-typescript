# Spec: rung-05 data-backed list round trip

The falsifiable claim: **a list whose rows are resource data — offline by
default, a data failure refuses named with zero bytes, a reload replays
byte-identically, and the loading/refused states are reads of the runtime,
never UI shadow state.** The emitted app holds no second list model.

## ADDED Requirements

### Requirement: the list document folds grammar-valid with a pinned schema

A blank log SHALL fold, when the rung's document builds, to a state that
passes the grammar gate and reads as one root (`rung05`) and one list node
(`rung05/list`) carrying a pinned resource schema — a version number and
typed fields (`name: string`, `count: number`, version 1) — with the rows
themselves as ordinary document data. The schema SHALL be document data,
pinned in `apps/rung-05/document.ts`; the seam's typed adapter
(`ts/resource.ts` law, unchanged) SHALL be the boundary the snapshot
crosses, never a second definition of the rows. A row SHALL be an ordinary
node under the list — no new grammar, no new event kind.

#### Scenario: the list folds grammar-valid

- GIVEN a blank log
- WHEN the rung's document builds
- THEN the folded state passes the grammar gate
- AND it reads as one root and one list node with a pinned schema and rows as ordinary document data

### Requirement: the resource runtime is offline by default

The runtime booting SHALL render the list from the folded state when there
is no provider contact of any kind — an empty list when the store is blank,
the last rows after a reload: offline is the default path, never a degraded
mode. A refresh act (a manual button) SHALL journal, when the provider
answers with a valid payload, the adopted rows as one typed gesture through
the same append path a point-verb edit uses, gated before append; the
validated snapshot SHALL be written through the seam and the fold SHALL be
the readback. No row SHALL be journaled before the seam's schema check
passes. A refresh SHALL be an explicit act, never a boot requirement; no
auto-refresh exists (the relay's manual sync doctrine, T20, mirrored). The
status read SHALL be `idle | loading | ready | refused:<name>` — a typed
read of the runtime, replaced only by a journaled write or a refusal.

#### Scenario: boot with no provider renders the list

- GIVEN the runtime booting with no provider contact of any kind
- THEN the list renders from the folded state — empty when the store is blank, the last rows after a reload
- AND offline is the default path

#### Scenario: a refresh journals adopted rows

- GIVEN a refresh act and a provider answering with a valid payload
- WHEN the runtime journals the adopted rows
- THEN they journal as one typed gesture through the same append path a point-verb edit uses
- AND the fold equals the runtime readback
- AND the snapshot survives through the seam

#### Scenario: the status is a typed read of the runtime

- GIVEN the runtime in any state
- WHEN the status is read
- THEN it is `idle | loading | ready | refused:<name>`
- AND it is replaced only by a journaled write or a refusal

### Requirement: refusals are named, never guessed

A refused act SHALL append zero bytes, SHALL name the construct, and SHALL
leave the last good rows rendering, with the refusal readable from the
runtime's status. The refusal table SHALL be fixed, not guessed:

| Construct | Refusal |
|---|---|
| Provider does not answer (offline fetch) | `rung05_fetch_failed` |
| Snapshot with a mismatched schema version or shape | `resource_snapshot_version_or_shape` (seam law) |
| A row cell of the wrong field type, or non-finite | `resource_field_type:<field>` (seam law) |
| Corrupt persisted snapshot JSON at read | `resource_snapshot_json` (seam law) |
| Any motion/clock construct in the document | `rung05_static` — motion is rung 03 |
| Unregistered emit target | `unregistered_source` (registry law) |

#### Scenario: a failed refresh refuses and the rows survive

- GIVEN a refresh whose provider does not answer
- WHEN the refresh runs
- THEN the refusal names `rung05_fetch_failed`
- AND zero bytes change
- AND the last good rows still render

### Requirement: the round trip closes as the gate

The round trip SHALL close on its gate list: (1) the document folds
grammar-valid and the schema is pinned; (2) a boot with no provider contact
renders the list (offline default); (3) a successful refresh journals
adopted rows, `fold(events)` equals the runtime readback, and the snapshot
survives through the seam; (4) a failed refresh refuses by name, zero bytes
change, and the last good rows still render; (5) a reload replays
byte-identically and the boot is clean (T23 rule — a refused replay never
kills the boot); (6) the loading and refused states are reads of the
runtime status, asserted equal to the runtime's read, not to any UI-local
state.

#### Scenario: the gate list holds

- GIVEN the list document and the resource runtime
- WHEN the round trip runs start to finish
- THEN every gate item passes in order
- AND the refusal and replay laws hold throughout

### Requirement: the emit renders the folded rows

`emitReactFiles` over a state carrying the list SHALL render the folded
rows deterministically (identical state → identical bytes) and SHALL import
the rung's runtime module as its store — the same module the node leg
tests. The loading/refused states SHALL render from the runtime's status
reads; the emitted app SHALL hold no shadow list.

#### Scenario: the emitted app holds no shadow list

- GIVEN a state carrying the list
- WHEN `emitReactFiles` runs
- THEN the emitted app renders the folded rows deterministically
- AND the loading/refused states render from the runtime's status reads
- AND the emitted app holds no shadow list
