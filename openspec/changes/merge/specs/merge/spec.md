# Spec: merge — convergence

> **Language:** TypeScript + Rust (T1 agreed). Depends on: ledger (closed), all
> later changes (closed). The v0.1.0 bytes (`DOCS/FORMAT.md`) are the contract;
> this spec freezes them and adds the merge that makes two offline machines agree.

## ADDED Requirements

### Requirement: The v0.1.0 format is frozen by fixture and gate

The file `core/tests/fixtures/v0.1.0.log` SHALL contain a pinned NDJSON log written
in the v0.1.0 spelling (`seq`, `t`, `w`, `kind`, `payload`; integers only; RFC 8785
canonical lines; `\n` terminated). The gate SHALL assert, on every `verify.sh` run:

1. `parse_log(fixture)` succeeds and folds to the state the fixture was written to
   produce.
2. `serialize_log(parse_log(fixture))` is byte-identical to the fixture bytes.
3. The SHA-256 of the fixture bytes equals a pinned literal in `core/tests/merge.rs`.

Any future change that alters how a v0.1.0 log parses or re-serializes SHALL fail
this gate. Adding a new event field, a format version field, or a new `kind` SHALL
be a breaking change refused by this gate until the fixture is re-pinned by
decision.

#### Scenario: A v0.1.0 log opens in v1.0.0 unchanged
- **GIVEN** the pinned `core/tests/fixtures/v0.1.0.log`
- **WHEN** `verify.sh` runs
- **THEN** parse, fold, re-serialize, and the pinned SHA-256 all succeed and match

#### Scenario: Format drift fails the gate
- **GIVEN** a hypothetical change that writes a new field into every event
- **WHEN** `verify.sh` runs
- **THEN** the fixture leg fails — the v0.1.0 bytes no longer re-serialize to the
  fixture bytes, and the gate exits non-zero before any surface is served

### Requirement: Merge is a pure, deterministic total order over the union

`core/src/merge.rs` SHALL expose `merge(a: &[Event], b: &[Event]) -> Vec<Event>`
that:

- orders the union by `(t, w, kind, canonical payload bytes)` — a total order over
  the event's recorded data, never over arrival order, never over caller order;
- dedupes events whose full recorded bytes are identical;
- renumbers `seq` densely from 0 in the resulting order;
- reads no wall clock (`t` is data already in the event; the core's no-clock
  needles in `core/tests/surface.rs` SHALL keep passing against `merge.rs`).

The fold SHALL read the merged log exactly as it reads any log: `fold(merged)`.

#### Scenario: Commutativity — both machines agree
- **GIVEN** logs `a` and `b` (disjoint edits, property-generated)
- **WHEN** `merge(a, b)` and `merge(b, a)` are each computed and folded
- **THEN** both merged logs are byte-identical and both folds are byte-identical

#### Scenario: Idempotence — re-merging changes nothing
- **GIVEN** logs `a` and `b`
- **WHEN** `merge(a, merge(a, b))` is computed
- **THEN** it is byte-identical to `merge(a, b)`

#### Scenario: Associativity — order of combining doesn't matter
- **GIVEN** logs `a`, `b`, `c`
- **WHEN** `merge(merge(a, b), c)` and `merge(a, merge(b, c))` are computed
- **THEN** both are byte-identical

#### Scenario: Same-field conflict resolves deterministically
- **GIVEN** two logs that both set `box/1.x` with different values at different `t`
- **WHEN** they are merged
- **THEN** the folded value is the write with the greater `t` (ties broken by `w`,
  then by payload bytes), and BOTH writes remain present in the merged log as
  replayable history

#### Scenario: Replay after merge is shuffle-invariant
- **GIVEN** a merged log `m` and a set of legal permutations of its events
  (permutations that respect nothing beyond the merge's own determinism is not
  claimed — see the note below)
- **WHEN** any such permutation is folded
- **THEN** the fold is byte-identical to `fold(m)`

> **Note, stated honestly (gates print what they did not prove):** `fold` is
> last-write-wins per `(path, field)` in event order, so *arbitrary* shuffles of a
> log that writes the same field twice do NOT fold to the same state. The law's
> `replay(shuffle(events)) == replay(events)` holds for logs whose writes are on
> disjoint fields — the case `ts/test-convergence.ts` already proves — and after
> merge, convergence is guaranteed by the merge's total order, not by shuffle.
> The property test asserts: (a) shuffle of disjoint-field events folds
> byte-identically, and (b) `fold(merge(a,b)) == fold(merge(b,a))` for ALL logs,
> including same-field writers. (a) is the law's sentence; (b) is the gate's real
> claim, and the gate prints this distinction.

### Requirement: Merge never trusts caller-provided identity

Merge SHALL treat the event's recorded bytes as its identity. There SHALL be no
`id` field accepted from a caller; events with identical recorded bytes are the
same event, and events differing in any byte are different events. No hash from a
caller is consulted.

#### Scenario: Two machines write the same bytes
- **GIVEN** two logs that each appended the byte-identical event for `box/1.x = 5`
- **WHEN** merged
- **THEN** the union contains that event exactly once

### Requirement: The durable store is a pure core with a TS-side I/O seam

`core/src/store.rs` SHALL provide a pure in-memory store: append (assigning `seq`
densely), snapshot (canonical NDJSON via the existing `serialize_log`), and load
(via the existing `parse_log`, skipping a torn trailing line per `DOCS/FORMAT.md`
§1). It SHALL contain no file I/O. `ts/store.ts` SHALL own the I/O seam: read a
file into bytes, hand them to the core, receive canonical bytes back, write them.
Node's fs is the test seam; the Tauri app binds the same seam.

#### Scenario: Persistence round-trip is byte-identical
- **GIVEN** a store that has appended a sequence of events
- **WHEN** the snapshot is written to a temp file, reloaded, and folded
- **THEN** the reloaded log is byte-identical to the snapshot and folds to the
  same state

#### Scenario: A torn final line is skipped, not a crash
- **GIVEN** a log file whose final line is a truncated JSON fragment (power loss
  mid-write)
- **WHEN** the store loads it
- **THEN** the truncated line is skipped, the log loads to the last valid line, and
  no error is raised

#### Scenario: Dense seq after append
- **GIVEN** a fresh store
- **WHEN** three events are appended
- **THEN** their `seq` values are 0, 1, 2, and the reloaded store preserves them

### Requirement: The binding exposes merge and store, strictly typed

`core/src/wasm.rs` SHALL export `mergeEvents(a: String, b: String) -> String`
(canonical NDJSON in, merged canonical NDJSON out) and the store snapshot/load
functions already exported (`serialize_log` / `parse_log` are the store's I/O).
`ts/index.ts` SHALL wrap them with zero-`any` strict types, matching the existing
binding style.

#### Scenario: WASM merge agrees with native merge
- **GIVEN** a pair of logs
- **WHEN** merged on the native leg and on the wasm leg
- **THEN** both merged logs are byte-identical (the cross-leg byte-identity law,
  same fixture discipline as the fold)

### Requirement: Gates print what they did not prove

`verify.sh` SHALL print `NOT PROVEN:` lines for: multi-process concurrent appenders
to one file, a server/relay round trip, and any automatic conflict UI. The green
gate SHALL be bounded by those lines, per the standing rule.

#### Scenario: The gate is bounded by its own gaps
- **GIVEN** a green `verify.sh`
- **WHEN** the output is read
- **THEN** the merge, freeze, and durability legs are PROVED lines, and concurrent
  appenders / server round trip / conflict UI are printed NOT PROVEN
