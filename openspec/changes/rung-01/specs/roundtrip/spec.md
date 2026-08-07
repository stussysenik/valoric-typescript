# Spec: rung-01 round trip

The falsifiable claim: **a document pointed at in the point verb folds to a
grammar-valid state, emits to deterministic React files, runs in a browser,
and publishes to an artifact that reopens to the same document events.** No
bridge, sync, or export anywhere in the loop.

## 1. The document (point verb)

GIVEN a blank log, WHEN a person points a small landing page (a `main` with a
`section` and a `div`, styled boxes) using the point verb's typed surface
(LogEngine + `set`/`mark_open`/`mark_close` writes), THEN the folded state
passes the grammar gate (`validateState` is null) and carries exactly the
pointed nodes with their integer geometry.

- Every write is an integer-coordinate event in the v0.1.0 canonical log.
- The log is append-only: the rung holds no mutation surface beyond `append`
  (the `surface.rs` law, unchanged).

## 2. The emit (react)

GIVEN that folded state, WHEN `emitReactFiles(state, rootPath)` runs, THEN it
produces one deterministic `.jsx` file per node path, sorted, each node
carrying `data-path` (document identity survives the emit), with a stable
`style` literal per node.

- Identical state in → identical bytes out (byte determinism, proven twice:
  once for the rung's own document).
- The emitted tree names no target id the core spells (`core/` blindness,
  `test-registry.ts` leg, unchanged).

## 3. The run (browser)

GIVEN the emitted files plus a host page, WHEN the app builds and is served,
THEN a real browser mounts it and the DOM contains the document's nodes —
probed by `data-path`, not by prose. A curl of the host page returning 200 is
NOT the gate: the gate is the mounted DOM.

- The gate leg builds and serves mechanically; the browser probe is a session
  E2E, reported as evidence, not self-certified.

## 4. The publish and reopen

GIVEN the document's canonical log, WHEN `createPublishArtifact` packs it
(with the rung's assets), THEN `unpackPublishArtifact` reopens it and
`fold(unpacked.log)` equals `fold(log)` — and for identical inputs the
artifact bytes are identical.

- Reopen means reopen: the unpacked log replays through the same fold, no
  second path to the document.
- A corrupted or truncated artifact refuses by name
  (`publish_invalid_header`, `publish_truncated`, `publish_unexpected_bytes`)
  — the rung reuses the existing pack surface, no new spellings.

## 5. Refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| A wire node in a rung-01 document | `rung01_unwired` — interactivity is rung 02 |
| A motion node or `expr/clock` | `rung01_static` — motion is rung 03 |
| An unregistered target in emit | `unregistered_source` (registry law, unchanged) |
| Corrupt publish bytes | named pack refusals, unchanged |

A refused document appends zero bytes and names the construct.
