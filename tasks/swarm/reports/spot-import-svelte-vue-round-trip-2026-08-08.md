# Spot: projections lanes 2+3 — import-svelte and import-vue closed red-first

Date: 2026-08-08 15:1x. Session: artisan spot (user: "take a spot, continue
until 150k worth of work; unit tests + programmatic gates only — visual
verdicts are the user's acts").

## The collision record first (three-writer lesson, live)

The tree had 6+ live writers at session start (60-73% CPU opencode procs
from 11:12PM; tracked writes within 20 minutes: `ts/workspace/shell.ts`,
`commands.ts`, `shell.css`, `ts/canvas/app.ts`, `painter.ts`,
`ts/design/tokens.ts`). My first choice — the EDIT wave (next[0]) — was
**clobbered within two minutes**: my `test-edit-direct.ts` was overwritten
by an army agent's `DirectManipulator`-API version (15:08, same minute as
my write). The 15:08 mtime set (`edit-direct/inspector`, `read-timing/
golem`, their test files) is a parallel session's lane scope; the 15:2x
read-series spot and 15:3x edit-wave spot have since recorded their own
folds. Per the parked collision precedents I did NOT re-fight the files: I
yielded the edit wave and the read series entirely (their lanes), and
pivoted to the PROJECTIONS change's two unclaimed lanes (import-svelte,
import-vue) — file-disjoint (`ts/adapters/svelte/*`, `ts/adapters/vue/*`),
untouched by any live writer. The army is also live in projections'
import-tokens lane (`ts/adapters/tokens/import.ts` exists, mid-flight).

## What was done

**Lane 2 — import-svelte** (`openspec/changes/projections`, tasks 2.1-2.3):

- `ts/adapters/svelte/read.ts` — the lane's reader surface: `readSvelte`
  routes to the shared markup reader's ONE dialect seam
  (`ts/adapters/markup/parse.ts` `planMarkup('svelte')`), so the emitter
  gate, the registry, and this lane can never drift apart. No dialect
  literal duplicated.
- `ts/adapters/svelte/import.ts` — the importer: `planSvelteImport` enforces
  the cap law BEFORE any import (LOC cap pre-parse, component cap
  pre-write — `SVELTE_CAP = { loc: 50_000, components: 200 }`, exported so
  the gate tests the law), names plan refusals `import_unmappable` (the
  refused construct carries zero bytes — it is never in the events), and
  `appendSvelteImport` writes every planned event through the standard
  writer (`mark_open..set*..mark_close`, the sink stamps `w: "import"`).
  `projection_silent_drop` / `projection_second_model` are structural laws
  named in the module doc: every planned event appended, no AST held.
- `ts/adapters/svelte/fixtures/unmappable.svelte` — a fully-unmappable
  fixture (a capitalized component reference) so the refusal test is
  byte-neutral by construction.
- `ts/adapters/svelte/test-import.ts` — 9 tests, red-first (module missing
  → ERR_MODULE_NOT_FOUND). Round trip (spec clause 1): a leaf with a text
  node imports → folds grammar-valid → emits svelte → re-imports to the
  SAME document events (clause 2); the brownfield `panel.svelte` fixture
  imports zero-refusal and emits deterministically; a component reference
  in an emitted tree refuses by name (the emit never drops a construct
  silently — the emit-gate precedent); `import_unmappable` zero-byte;
  `projection_too_large` zero-byte (both caps, generated sources); reload
  replays byte-identically (T23, clause 4); NOT PROVEN lines printed.

**Lane 3 — import-vue** (tasks 3.1-3.3): the exact mirror —
`ts/adapters/vue/read.ts` (`planMarkup('vue')`, transparent `<template>`),
`ts/adapters/vue/import.ts` (`VUE_CAP`), `fixtures/unmappable.vue`, and
`test-import.ts` (9 tests) — the `page.vue` fixture round-trips, the SFC
leaf with text round-trips event-for-event, both caps refuse byte-neutral.

## Verification (all mine, run headless)

- `node --experimental-strip-types --test ts/adapters/svelte/test-import.ts
  ts/adapters/vue/test-import.ts` → **18/18** (twice).
- tasks.md Verify gates: 2.1 / 2.3 / 3.1 / 3.3 exit 0 (grep gates).
- `npx oxlint` on all six lane files → 0 errors.
- `npx tsc --noEmit`: my files 0 errors. Tree-wide reds are the ARMY's
  in-flight files ONLY (edit-motion/shell.ts edit-undo bindings,
  test-edit-direct/inspector/layers/undo, tokens/import.ts) — recorded,
  not fixed (revert-war class, the 03:43 git-restore lesson).
- No regression: `ts/test-svelte-vue.ts` + `ts/adapters/markup/
  test-text-import.ts` → 13/13 (the emit gate and the text materializer
  still green with the new lane files in place).
- `registry.ts` untouched (the wiring lane's file; the lanes' entry shapes
  are exported for it: `svelteImportPlan`/`svelteAppend`,
  `vueImportPlan`/`vueAppend`).

## NOT PROVEN (printed by the gates, never claimed)

Real-world svelte/vue files beyond the lanes' fixtures (the patient is the
fixture today — VISION §4); cross-target (svelte→react) round trips; user
verdicts on imported surfaces (Face Law, law §9); cumulative `./verify.sh`
on a settled tree (PM-01 wires the legs there — the tree has live writers
all session, T38 §1.3).

## YIELDS

- PM-01 (settled tree): wire the two lanes' suites into verify.sh house-style
  (the svelte/vue import legs under the projections block, or per the
  register's wiring order) — insertion recorded, legs standalone.
- The wiring lane (`registry.ts`) re-points the `svelte`/`vue` entries'
  importers at the lane files when the army's lanes settle.
- Not committed — the commit is the user's act (T38 §1.3).
