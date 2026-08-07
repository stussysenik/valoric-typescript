# Rung 06 refusals — what this rung refuses, by name

The rung's falsifiable claim (openspec/changes/rung-06/proposal.md): **one
document folds once, emits to react + svelte + vue deterministically, and a
leaf node's emit re-imports to the same document events — no bridge, sync, or
export anywhere in the loop.** Everything the loop cannot hold is refused by
name, and a refused construct changes zero bytes.

## The loop's boundaries

| Construct | Refusal | Where |
|---|---|---|
| A second document per target | `rung06_one_document` | the rung's one log is the only document; the test asserts the folded state carries exactly the pointed nodes |
| An unregistered target in emit | `unregistered_source` | the registry law (`ts/adapters/registry.ts`), unchanged — nothing is appended |
| A registered entry without an importer | `no_importer` | the registry law, unchanged — `next` is registered-emitter-only |
| An emitted component reference on re-import | `component:<name>` | the importers' honest boundary: a tree root that imports children refuses on re-import — the full-tree round trip is NOT claimed |
| Foreign style fields / string props on import | `style.<key>` / `prop:<key>` | the react reader, unchanged — the document holds integers only |
| Emitter identity markers on import | skipped, never refused | `data-path` / `data-wire` / `data-motion` and `position: 'relative'` are the emitter's own presentation, not document material — the reader skips them like scaffolding |

## What the rung does not prove

- **The full-tree round trip.** An emitted tree whose files import each other
  refuses its component references by name on re-import (the adapters'
  honest boundary, unchanged). The rung's round trip is leaf-scoped and says
  so.
- **The three browser mount verdicts.** The emitted trees build and serve
  mechanically; a real browser mounting them and the DOM carrying the
  document's nodes by `data-path` is session evidence, and the visual
  verdict stays the user's (CLAUDE.md §5, §9 — no visual gate is ever
  self-certified).
- **Svelte/vue runtime mounts.** No svelte or vue compiler ships in this
  repo; the svelte and vue hosts serve the emitted source, and their mount
  is not claimed.
