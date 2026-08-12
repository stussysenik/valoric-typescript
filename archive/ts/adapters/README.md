# ts/adapters/ — the codex (code-output contract / per-target emitters)

OWNS:
The single authority for how the workbench publishes to any target language and how
any foreign source is projected *in*. `registry.ts` — the closed target index
(`registry`, `entry(id)`, `importSource(...)`, `planSource(...)`, `BLIND_NEEDLES`
(the ids core must never spell), `RegistryEntry`/`TargetFile`/`RegistryKind`);
every entry carries a `contract`, a `fixture`, and (when live) an `emit` fn and/or
an `importer`. `contract.ts` — the import contract (`Importer`, `ProjectionPlan`,
`ProjectionEvent`, `Refusal`, `Append`). Per-target emitters: `react/emit.ts`
(`emitReactFiles`, `emitReactApp`), `flutter/emit.ts` (`emitFlutterFiles`,
`emitFlutterApp`), `svelte/emit.ts` (`emitSvelteFiles`, `emitSvelteFilesApp`),
`vue/emit.ts` (`emitVueFiles`, `emitVueFilesApp`), `haxe/emit.ts`
(`emitHaxeFiles`). Per-source importers: `react/index.ts` (`reactImporter`,
`planReactImport`, `appendReactImport`), `markup/index.ts` (`svelteImporter`,
`vueImporter`), `tokens/import.ts` (`tokenImporter`, `planTokenImport`,
`appendTokenImport`, `TOKEN_KINDS`, `MAX_TOKENS=256`), capped lanes
`svelte/import.ts` / `vue/import.ts` (`planComponent`, `MAX_LOC=50_000`). The
shared markup parser: `markup/parse.ts` (`planMarkup`, `MarkupKind`) +
`markup/read.ts` (`readMarkup`); the token read seam: `tokens/read.ts`
(`readToken`, `tokenPath`).

REFUSES:
- Core never spells a target id (`BLIND_NEEDLES`: react, flutter, svelte, vue,
  python, haxe, expo, lua, gsap, origami, widget, jsx, nextjs).
- Every importer either imports or refuses by name — `projection_silent_drop`
  never fires. An unregistered source refuses `unregistered_source`; a registered
  entry with no importer refuses `no_importer`.
- Tokens: closed kind set (`color|type|spacing|radius|motion`); unknown kind
  refuses `import_token_unknown_kind`; hex must pack to `0xRRGGBB`; colors/px/ms
  bounds are closed. Files over `MAX_LOC` (50k) / `MAX_TOKENS` (256) refuse before
  any parse begins, zero bytes.
- An importer never constructs state — it only appends through the same sink a
  human drag takes.

INTERFACE:
Neighbors import:
- `import { registry, entry, importSource, planSource, BLIND_NEEDLES }
  from './adapters/registry.ts'`
- `import type { Importer, ProjectionPlan, ProjectionEvent, Refusal, Append }
  from './adapters/contract.ts'`
- Emitters: `import { emitReactFiles } from './adapters/react/emit.ts'` (and
  `flutter/emit.ts`, `svelte/emit.ts`, `vue/emit.ts`). The registry is the
  dispatch: callers go through `importSource(append, source, input, rootPath)` /
  `planSource(...)`, never through an emitter directly.

DONE-LIST:
Mechanically proven, with gates:
- `node --experimental-strip-types --test ts/test-registry.ts` — registry closed set
  + every fixture folds grammar-valid + implemented emitters deterministic +
  unregistered source refuses by name + core spells no target id.
- `node --experimental-strip-types --test ts/test-svelte-vue.ts` — brownfield
  `.svelte`/`.vue` import through the registry with zero refusals, emit
  deterministic, emitted leaf re-imports to same events.
- `node --experimental-strip-types --test ts/test-react-reader.ts` — react reader
  canonical digits + bounded recovery.
- `node --experimental-strip-types --test ts/test.ts` — react roundtrip
  (`react/roundtrip.ts` `roundTripPage`) + flutter harness
  (`flutter/test-harness.ts`).
- `node --experimental-strip-types ts/adapters/flutter/run-emit.ts` — flutter emit
  (always); `flutter build bundle` if toolchain present.
- `node --experimental-strip-types --test ts/adapters/markup/test-text-import.ts
  ts/test-text-emit.ts ts/test-text-undo.ts ts/test-text-materialize.ts` —
  text-in-document lane.
- `bash apps/rung-06/build.sh && node --experimental-strip-types --test
  apps/rung-06/test.ts` — one doc → react + svelte + vue trees, refusals
  byte-neutral.
- `NOT PROVEN`: the adapter lane self-tests (`svelte/test-import.ts`,
  `vue/test-import.ts`, `tokens/test-import.ts`, `react/roundtrip.ts`,
  `flutter/test-harness.ts`) are exercised only through the top-level files
  above, not standalone-gated.
