# rung-05 refusals — the data-backed list, and what it refuses

The falsifiable claim (openspec/changes/rung-05/specs/roundtrip/spec.md): **a
list whose rows are resource data — offline by default, a data failure refuses
named with zero bytes, a reload replays byte-identically, and the
loading/refused states are reads of the runtime, never UI shadow state.** The
emitted app holds no second list model.

A refused act appends zero bytes and names the construct. The list below is
the complete set this rung recognizes; nothing else is refused by name.

| Construct | Refusal |
|---|---|
| The provider does not answer (offline fetch) | `rung05_fetch_failed` |
| The store rejects the persist write (disk full, quota, io) | `persist_failed` — the in-memory log stays authoritative, the store keeps its last settled snapshot, the next settle point retries |
| Snapshot with a mismatched schema version or shape | `resource_snapshot_version_or_shape` (seam law) |
| A row cell of the wrong field type, or non-finite | `resource_field_type:<field>` (seam law) |
| A row that is not a record | `resource_row_shape` (seam law) |
| Corrupt persisted snapshot JSON at read | `resource_snapshot_json` (seam law) |
| Any motion/clock construct in the document | `rung05_static` — motion is rung 03 |
| Unregistered emit target | `unregistered_source` (registry law) |
| A corrupt log at boot | the named grammar refusal of the first refusing op; the valid prefix boots (T23) |

## What this rung is

- One document: a root, a list node carrying the pinned schema version as
  ordinary document data, and rows as ordinary document data — every adopted
  row is an ordinary node under the list (the row's name is its path, its
  count is an i64 field), carrying the display ref the emitted app reads the
  count through. All ordinary events on the v0.4.0 log. The row count is a
  read of the document's children, never a stored field — a stored count
  would be a second definition of the rows. The resource id is named by the
  document module; the seam (`ts/resource.ts`, closed) is the typed boundary
  the snapshot crosses, never a second definition of the rows.
- One runtime (`apps/rung-05/runtime.ts`): boots offline-default (a boot is
  never a fetch), reads the document by folding the same log it appends to,
  and journals a refresh's adopted rows as one typed gesture through the same
  append path a point-verb edit uses, schema-checked by the seam *before*
  append. `fold(events)` equals the readback; the status read is
  `idle | loading | ready | refused:<name>`, replaced only by a journaled
  write or a refusal.
- One emit: the emitted tree renders the folded document deterministically
  (identical state → identical bytes) and imports the rung's runtime as its
  store; the loading/refused states render from the runtime's status reads.

## What this rung is not

- Not a fetch-on-boot: a refresh is an explicit manual act (a button), never
  a boot requirement — the relay's manual-sync doctrine (T20), mirrored.
- Not motion: no playhead, no clock, no `expr/clock`. Rung 03 owns that; a
  motion node in this document is refused.
- Not a server: no relay, no accounts. Rungs 04 and 07+ own those.
- Not a second model: the runtime never copies the rows into component
  state. The UI subscribes to the runtime's folded snapshot and reads
  `rows()` + `status()` from the runtime — a reload replays the same log and
  boots clean (T23), never re-fetching.

## NOT PROVEN

- The browser mount: the built app at `apps/rung-05/dist/` serves and is
  probed by the session, but the face verdict is the user's (CLAUDE.md §5).
- The offline path in a real browser: the node leg proves the offline
  provider refuses named; the browser probe records the same through the
  session's network emulation, as session evidence.
- The `readback == fold` equality is proven for the node leg's simulations;
  the browser leg's store is the same function over the same wasm, and the
  session's browser probe is recorded as evidence.
