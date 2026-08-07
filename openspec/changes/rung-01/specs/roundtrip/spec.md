# Spec: rung-01 round trip

The falsifiable claim: **a document pointed at in the point verb folds to a
grammar-valid state, emits to deterministic React files, runs in a browser,
and publishes to an artifact that reopens to the same document events.** No
bridge, sync, or export anywhere in the loop.

## ADDED Requirements

### Requirement: the point verb folds a grammar-valid document

A blank log SHALL fold, when a person points a small landing page (a `main`
with a `section` and a `div`, styled boxes) using the point verb's typed
surface (LogEngine + `set`/`mark_open`/`mark_close` writes), to a state
that passes the grammar gate (`validateState` is null) and carries exactly
the pointed nodes with their integer geometry. Every write SHALL be an
integer-coordinate event in the v0.1.0 canonical log, and the log SHALL be
append-only: the rung holds no mutation surface beyond `append` (the
`surface.rs` law, unchanged).

#### Scenario: the pointed page folds grammar-valid

- GIVEN a blank log
- WHEN a person points a small landing page with the point verb's typed surface
- THEN the folded state passes the grammar gate
- AND it carries exactly the pointed nodes with their integer geometry

### Requirement: the emit is deterministic per node

`emitReactFiles(state, rootPath)` over the folded state SHALL produce one
deterministic `.jsx` file per node path, sorted, each node carrying
`data-path` (document identity survives the emit), with a stable `style`
literal per node. Identical state in SHALL produce identical bytes out
(byte determinism, proven twice — once for the rung's own document). The
emitted tree SHALL name no target id the core spells (`core/` blindness,
`test-registry.ts` leg, unchanged).

#### Scenario: identical state emits identical bytes

- GIVEN a folded state
- WHEN `emitReactFiles(state, rootPath)` runs twice
- THEN the two runs produce identical bytes
- AND one deterministic `.jsx` file exists per node path, sorted, each carrying `data-path`

### Requirement: the run is the mounted DOM, not a curl

The emitted files plus a host page SHALL build and serve, and a real
browser SHALL mount the app with the document's nodes in the DOM — probed
by `data-path`, not by prose. A curl of the host page returning 200 SHALL
NOT be the gate: the gate is the mounted DOM. The gate leg SHALL build and
serve mechanically; the browser probe SHALL be a session E2E, reported as
evidence, not self-certified.

#### Scenario: the mounted DOM carries the document's nodes

- GIVEN the emitted files plus a host page
- WHEN the app builds and is served and a real browser mounts it
- THEN the DOM contains the document's nodes, probed by `data-path`

### Requirement: publish reopens to the same document

Packing the document's canonical log with the rung's assets SHALL produce
an artifact that `unpackPublishArtifact` reopens to `fold(unpacked.log)`
equal to `fold(log)` — and identical inputs SHALL produce identical
artifact bytes. Reopen SHALL mean reopen: the unpacked log replays through
the same fold, no second path to the document. A corrupted or truncated
artifact SHALL refuse by name (`publish_invalid_header`,
`publish_truncated`, `publish_unexpected_bytes`) — the rung reuses the
existing pack surface, no new spellings.

#### Scenario: the artifact reopens byte-identically

- GIVEN the document's canonical log
- WHEN `createPublishArtifact` packs it and `unpackPublishArtifact` reopens it
- THEN `fold(unpacked.log)` equals `fold(log)`
- AND identical inputs produce identical artifact bytes

### Requirement: refusals are named, never guessed

A refused document SHALL append zero bytes and SHALL name the construct.
The refusal table SHALL be fixed, not guessed:

| Construct | Refusal |
|---|---|
| A wire node in a rung-01 document | `rung01_unwired` — interactivity is rung 02 |
| A motion node or `expr/clock` | `rung01_static` — motion is rung 03 |
| An unregistered target in emit | `unregistered_source` (registry law, unchanged) |
| Corrupt publish bytes | named pack refusals, unchanged |

#### Scenario: a refused document is named and byte-neutral

- GIVEN a construct a rung-01 document cannot carry — a wire or motion node
- WHEN the document folds
- THEN the refusal names the construct
- AND zero bytes are appended
