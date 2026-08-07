# Spec: relay — the round trip

> **Language:** TypeScript + Rust (T1 agreed). Server edge: Rust, same core.
> Depends on: merge (closed) — the merge law is the relay's only resolver; the
> v0.1.0 bytes (`DOCS/FORMAT.md`) are the contract on both sides of the wire.
> The sibling's sync (`~/Desktop/valoric/sync/`, read-only) is the mined shape.
> T20 (agreed) ruled the four open questions: full-log exchange, axum, manual
> sync, no device attribution.

## ADDED Requirements

### Requirement: The relay is the core crate, never a second model

A `server/` workspace member SHALL embed `valoric-core` (rlib) and SHALL call
the core's `merge`, `parse_log`, and `serialize_log` for every document
operation. There SHALL be no document logic in the server crate: no fold, no
grammar, no op construction — only routing, storage, and the merge call. The
pure relay (`core/src/relay.rs`, `relay_sync(cache, client)`) SHALL be the
same law exported through wasm, with a cross-leg fingerprint pin on both
legs.

#### Scenario: The relay merges with the core's law
- **GIVEN** a relay holding stored log `s` and a request body log `b`
- **WHEN** `handle` processes the sync
- **THEN** the response bytes equal `serialize_log(merge(s, b))` computed
  directly against the core — the relay added no ordering of its own

#### Scenario: The pure relay is byte-identical on every leg
- **GIVEN** a cache log and a client log
- **WHEN** `relay_sync` runs on native and on wasm32
- **THEN** both responses hash to the same pinned fingerprint asserted by both
  legs, and the wasm wrapper's output equals the local `mergeEvents` output
  byte for byte

### Requirement: The wire is the v0.1.0 log, canonical by refusal

The request body SHALL be a canonical v0.1.0 NDJSON log. The server SHALL
accept a body only if it is byte-stable under parse→re-serialize — `body ==
serialize_log(parse_log(body))` — and SHALL otherwise answer 400 with a
refusal naming the reason (`relay_malformed`). A malformed body SHALL change
no byte of the store. The response (200) SHALL be the merged canonical NDJSON
log; there SHALL be no envelope, no metadata record, no second format.

#### Scenario: A non-canonical upload is refused byte-neutrally
- **GIVEN** a request body that parses but does not re-serialize to itself
  (a mid-file malformed line, a torn tail, or a non-canonical spelling)
- **WHEN** the body is synced
- **THEN** the response is 400 with a named `relay_malformed` refusal and the
  store's bytes are unchanged

#### Scenario: A push is a pull
- **GIVEN** a device whose local log is empty (a first run)
- **WHEN** it pushes the empty log to a relay that already stores a log
- **THEN** the response is the stored merged log — clone needs no second
  endpoint

### Requirement: The relay store is one canonical log per project, replaced atomically

The relay SHALL persist each project as one file `<store>/<project>.log` in
the v0.1.0 format, so any ledger reader can read a relay's store. The only
write SHALL be an atomic replace: serialize the merged log to a temp file in
the store directory, then rename over the live file. Project ids SHALL be
restricted to letters, digits, `-`, and `_` (`.` blocks `..`, `/` and `\`
block traversal), refused by name otherwise. The server SHALL serve one
connection at a time — no concurrent access to a project's file.

#### Scenario: A relay store is a readable ledger
- **GIVEN** a relay that has synced a project
- **WHEN** the store file is read with `parse_log` and folded
- **THEN** it parses, folds, and re-serializes byte-identically — no sync code
  is needed to read it

#### Scenario: Double sync is idempotent
- **GIVEN** a client that pushes its log twice
- **WHEN** the second push returns
- **THEN** the store file is byte-identical after both, and the second
  response equals the first

### Requirement: The bind law and the axum shell

The server binary (`valoricd`, axum per T20) SHALL bind loopback addresses
only (127.0.0.1, localhost, ::1); any other bind request SHALL be refused by
name before a socket opens. The binary SHALL serve one connection at a time,
close each connection after one response, answer `OPTIONS` preflight for
loopback origins only, and set `Access-Control-Allow-Origin` to a request's
origin only when that origin is loopback. `handle` SHALL take the store root
as an argument and touch no socket, so tests exercise the identical bytes
without a port; `app(store)` SHALL be the axum router around it.

#### Scenario: A non-loopback bind is refused by name
- **GIVEN** a bind address of `0.0.0.0`
- **WHEN** the binary starts
- **THEN** it prints a refusal naming the bind law and exits non-zero before
  any socket accepts

#### Scenario: The endpoints run without a port
- **GIVEN** the tests in `server/tests/`
- **WHEN** they call `handle` directly
- **THEN** sync round trips, refusals, and store bytes are exercised on the
  identical code path the socket shell serves

### Requirement: The client seam is a transport argument with named refusals

`ts/relay.ts` SHALL expose `syncProject(call, project, log)` where `call` is a
transport function `(method, target, body) -> Promise<string>` —
`fetchCall(RELAY_BASE_URL)` in the app, a fake in tests (the sibling's `Call`
shape). It SHALL push canonical NDJSON and return the merged canonical NDJSON
on 200. A connection failure SHALL raise `relay_unreachable`; a non-200
response SHALL raise `relay_refused` carrying the server's named reason. The
seam SHALL be pure over the transport: the same code path is provable without
a socket.

#### Scenario: The seam names its refusals
- **GIVEN** a transport that raises and a transport that answers 400
- **WHEN** `syncProject` runs against each
- **THEN** the first raises `relay_unreachable` and the second raises
  `relay_refused` with the server's reason, and neither has touched the local
  log

### Requirement: Adopt, never import — and the conflict UI reports, never asks

A client that receives a merged log SHALL adopt it through the existing reopen
path (`saveDocument` → `replayLog` → `rebuildDag`): no local event is
appended, no op is re-journaled, and a reload replays the adopted bytes
byte-identically. `describeMerge(local, merged)` SHALL return the count of
events present in the merged log that were absent locally (never negative —
the merged log contains the union) and the writer classes of those events
(T20: no device attribution). The workspace SHALL show a sync status ("not
synced" until the first successful sync, then "synced · N merged from relay"
after one that returns remote events) and SHALL surface a transient notice
when remote events were merged, naming the count and writer classes. Merge
resolution SHALL never prompt: the law is deterministic, and the losing write
stays in the log and in history.

#### Scenario: Two offline devices converge through the relay
- **GIVEN** devices A and B, each holding an offline log, and a relay
- **WHEN** A pushes, B pushes, then both push again
- **THEN** both devices hold byte-identical logs, each equal to
  `serialize_log(merge(A_log, B_log))` computed locally, and the conflict UI
  shows the remote-event count without prompting

#### Scenario: An adopted merge survives reload
- **GIVEN** a device that adopted a merged log
- **WHEN** it reloads
- **THEN** the replayed document is byte-identical to the adopted log and
  renders/undoes as the reopen path already proves

### Requirement: Gates print what they did not prove

`verify.sh` SHALL print PROVED lines for: the pure relay (core leg, both
legs, fingerprint pin), the seam (`ts/test-relay.ts`: pure law, Call seam,
readout), and the server crate (`cargo test --package valoric-relay`,
including the live round trip — `round_trip.rs` spawns `valoricd` on an
ephemeral loopback port, two device logs sync through real HTTP, both
converge to the locally-computed `merge(a,b)` bytes, the store file parses as
a ledger, a malformed upload is refused by name, the process is killed and
the temp store removed). The merge-era NOT PROVEN lines for the server/relay
round trip and the automatic conflict UI SHALL be removed, and the following
SHALL be printed instead: relay power-loss atomicity (no fsync policy on the
store), concurrent syncs (one connection at a time), TLS/auth/public binding,
and auto-sync on settle.

#### Scenario: The gate is bounded by its own gaps
- **GIVEN** a green `verify.sh`
- **WHEN** the output is read
- **THEN** the relay legs are PROVED lines and the four gaps above are printed
  NOT PROVEN
