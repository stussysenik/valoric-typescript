# rung 14 — the CAD/BIM venue: refusals (named, never guessed)

`apps/rung-14/` is the venue-14 build lane (openspec/changes/venues,
specs/cad/spec.md). Geometry and constraint nodes are ordinary document
data: the rung-09 matrices (equal/proportional/min-max) extended to points
and edges — the extension is this change's documented decision (venues
tasks.md 14.3), never a silent schema drift. A refused act appends zero
bytes and names the construct; the document stays valid and replayable.

| Construct | Refusal | Where it fires |
|---|---|---|
| A STEP/DWG construct with no document node (BSPLINE, MESH, TENSION, a duplicate id, a malformed record) | `venue14_unmappable_construct` | `import.ts parseStep/parseDwg` — nothing dropped, nothing guessed; the import never journals a partial stream. "Malformed" includes a non-canonical integer (leading zeros or a value beyond `Number` precision — the canonical-digits law, rung-09), trailing bytes after the closing paren, and a surplus argument (the extended set is closed) |
| A geometry node outside the extended set (a kind other than point/edge, or a path outside the venue) | `venue14_geometry_kind` | `document.ts gateGeometry` — the seam's judgment over the candidate fold |
| A constraint the solver cannot express (a field outside the closed set, an edge or matrix reference to a missing point) | `rung09_constraint_kind` | `document.ts gateGeometry` — shared law (rung-09) |
| A viewport holding a second document model | `venue14_second_model` | by construction — `runtime.ts read()` IS the engine's fold; `viewport()` is a deterministic read of it |
| A viewport mutation that is not a document event (a move of a point not in the document, a write outside `rung14/**`) | `venue14_viewport_mutation` | `runtime.ts movePoint/journalRaw` |
| A rejected store write (shared seam law, sweep-7) | `persist_failed` | `runtime.ts persist` — the in-memory log stays authoritative; the next persist retries |

## The round trip (the gate list)

1. STEP/DWG bytes in, document events out — ONE gesture (`w:"import"`),
   identical bytes -> identical events twice; the folded state passes the
   grammar gate; a construct with no document node refuses by name.
2. Geometry + constraint nodes are ordinary document data (the rung-09
   matrices extended: eq/prop/min/max on points, from/to on edges).
3. The viewport is a projection: it renders the folded state through the
   typed seam; an edit journals the same events a point-verb edit uses and
   is undoable across the DAG.
4. Each refusal above is enforced by name and byte-neutral.
5. A reload replays byte-identically and boots clean (T23).

## NOT PROVEN (named, said so)

- The viewport's visual verdict — the user's (law §9).
- Real-world STEP and DWG corpora — the fixtures are the frozen first-rung
  subset.
- The extended solver's solved output — the matrices are document data; the
  solver run stays a rung-09 law.

## NOT BUILT (named, said so)

- BIM semantics beyond the matrix set — rooms, levels, families: no node
  kind exists for them (a `rung14_*` refusal would name each; none is
  built).
- A second geometry engine — the viewport is a projection of the fold,
  never a parallel model (`venue14_second_model` refused by construction).
- Real STEP/DWG file formats — the import speaks the frozen first-rung
  subset; a real corpus is NOT PROVEN.
