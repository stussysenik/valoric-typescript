# Proposal: rung-06 — multi-surface doc (one document, three emitters)

> **Status:** proposed 2026-08-07.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — rung 06 of the ladder.
> **Language:** TypeScript only — the rung touches no core surface (T1 agreed).
> **Depends on:** emit-react (closed), registry (closed, Wave F), svelte/vue
> adapters (closed, 48f5b32), markup importers (closed, 48f5b32).

## Why

The product claim (`CLAUDE.md` §1): **one document, three verbs, no export
step.** Rung 06 proves the *surface* leg of the claim: the identical folded
state emits to React, Svelte, and Vue — three running artifacts, zero
per-target document edits. The middle is target-blind (proven for react +
flutter in v0.6.0); this rung widens that proof to three web targets and
closes the loop by re-importing an emitted leaf back to the same document
events.

The falsifiable claim: **one document folds once, emits to react + svelte +
vue deterministically, and a leaf node's emit re-imports to the same
document events — no bridge, sync, or export anywhere in the loop.**

## What it refuses

- **Per-target documents.** There is one log. A rung that forks the document
  per emitter is a refusal, named — `rung06_one_document`.
- **A second core.** Emit is registry dispatch (`ts/adapters/registry.ts`);
  the rung adds no new grammar, no new vocabulary, no new target logic in
  the core. The core stays blind to every target (the registry blindness
  gate, unchanged).
- **Full-tree round trip.** Component references between emitted files are
  refused on re-import by name (the adapters' honest boundary, unchanged) —
  the rung's round trip is leaf-scoped and says so.
- **Server work.** No relay, no accounts. Rung 07 is the two-device rung.

## The gate that matters (red-first)

`node --experimental-strip-types --test apps/rung-06/test.ts` fails red before
the rung's code lands, then proves: one document folds grammar-valid; emit
to react, svelte, and vue is deterministic (byte-identical on repeat, all
three targets); the leaf round trip re-imports to the same document events
through the registry's registered importers; an unregistered or
importer-less target refuses by name and appends zero bytes.

The browser mounts of the three emitted apps are not self-certified: the
session serves each and probes the DOM by `data-path` in a real browser, and
says so (`CLAUDE.md` §5, `NOT PROVEN` where unproven).

## Open questions

None. The rung is specified; the ladder is the backlog (`DOCS/APP-LADDER.md`
Rules).

## What closes it

1. `apps/rung-06/` ships as a real project: the one document (canonical
   log), the three emitted apps (react + svelte + vue) with host pages,
   refusal list, and gate leg.
2. `verify.sh` runs the rung leg and prints what it proved.
3. The session's browser probes (chrome-devtools) are recorded as evidence in
   `tasks/state.json` — the face verdict stays the user's.
