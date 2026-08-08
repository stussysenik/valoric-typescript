# Tasks: projections — the import lanes (lanes 02–08 shape)

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
One lane = one adapter directory + one test file; the registry
(`ts/adapters/registry.ts`) is the wiring lane's file only. No task touches
`verify.sh` (PM-01's file), `tasks/state.json`, `tasks/session.log`, or
another lane's files.

## 1. The proposal and the lanes

- [ ] 1.1 `proposal.md` ships: the strongest objection (imports stop at two
      lanes), the why (VISION §4's "any codebase is a projection"), what it
      refuses (no second model, no silent drops, no new toolchain, no
      shared-file collisions, no patient beyond the cap), open questions
      with draft answers, and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/projections/proposal.md && grep -q "projection_silent_drop" openspec/changes/projections/proposal.md && grep -q "50k LOC" openspec/changes/projections/proposal.md'`
- [ ] 1.2 **Gate:** each lane spec below names its refusals and its
      round-trip gate clauses, so the lane can write a red-first test before
      any code lands.
  - Verify: `bash -lc 'for f in openspec/changes/projections/specs/*/spec.md; do grep -q "round trip" "$f" || exit 1; done'`

## 2. import-svelte — the svelte import lane

- [ ] 2.1 `ts/adapters/svelte/test-import.ts` exists and fails red against
      the missing importer: it names the lane, imports `import.ts`, and maps
      every round-trip clause in `specs/import-svelte/spec.md` to an
      assertion (component folds, emit re-emits, unmappable refuses).
  - Verify: `bash -lc 'test -f ts/adapters/svelte/test-import.ts && grep -q "import-svelte" ts/adapters/svelte/test-import.ts'`
- [ ] 2.2 `ts/adapters/svelte/import.ts` + `read.ts` ship the importer: a
      svelte component parses to `w: "import"` events via the standard
      writer; the refusals `import_unmappable` / `projection_silent_drop` /
      `projection_too_large` append zero bytes. A fixture component lives in
      the lane's `fixtures/`.
  - Verify: `node --experimental-strip-types --test ts/adapters/svelte/test-import.ts`
- [ ] 2.3 **Gate:** the round trip holds — import → fold → the lane's emit →
      re-import yields the same document events; refusals are byte-neutral.
  - Verify: `bash -lc 'grep -q "import_unmappable" ts/adapters/svelte/import.ts && grep -q "projection_too_large" ts/adapters/svelte/import.ts'`

## 3. import-vue — the vue import lane

- [ ] 3.1 `ts/adapters/vue/test-import.ts` exists and fails red against the
      missing importer: it names the lane, imports `import.ts`, and maps
      every round-trip clause in `specs/import-vue/spec.md` to an assertion
      (SFC folds, emit re-emits, unmappable refuses).
  - Verify: `bash -lc 'test -f ts/adapters/vue/test-import.ts && grep -q "import-vue" ts/adapters/vue/test-import.ts'`
- [ ] 3.2 `ts/adapters/vue/import.ts` + `read.ts` ship the importer: a vue
      SFC parses to `w: "import"` events via the standard writer; the
      refusals `import_unmappable` / `projection_silent_drop` /
      `projection_too_large` append zero bytes. A fixture SFC lives in the
      lane's `fixtures/`.
  - Verify: `node --experimental-strip-types --test ts/adapters/vue/test-import.ts`
- [ ] 3.3 **Gate:** the round trip holds — import → fold → the lane's emit →
      re-import yields the same document events; refusals are byte-neutral.
  - Verify: `bash -lc 'grep -q "import_unmappable" ts/adapters/vue/import.ts && grep -q "projection_too_large" ts/adapters/vue/import.ts'`

## 4. import-tokens — the design-token import lane

- [ ] 4.1 `ts/adapters/tokens/test-import.ts` exists and fails red against
      the missing importer: it names the lane, imports `import.ts`, and maps
      every round-trip clause in `specs/import-tokens/spec.md` to an
      assertion (tokens fold to theme nodes, the seam resolves them,
      unpackable values refuse).
  - Verify: `bash -lc 'test -f ts/adapters/tokens/test-import.ts && grep -q "import-tokens" ts/adapters/tokens/test-import.ts'`
- [ ] 4.2 `ts/adapters/tokens/import.ts` + `read.ts` ship the importer: a
      JSON token file parses to `theme:` events via the standard writer; the
      refusals `import_token_unpackable` / `import_token_non_integer` /
      `projection_silent_drop` / `projection_too_large` append zero bytes.
      A fixture token file lives in the lane's `fixtures/`.
  - Verify: `node --experimental-strip-types --test ts/adapters/tokens/test-import.ts`
- [ ] 4.3 **Gate:** the round trip holds — import → fold → the token seam
      resolves the file's values; refusals are byte-neutral.
  - Verify: `bash -lc 'grep -q "import_token_unpackable" ts/adapters/tokens/import.ts && grep -q "import_token_non_integer" ts/adapters/tokens/import.ts'`

## 5. The wiring lane (one agent, the registry)

- [ ] 5.1 `ts/adapters/registry.ts` registers the three lanes: one entry per
      adapter (svelte, vue, tokens), each resolvable by the same registry
      law every adapter follows — no duplicate, no dead entry.
  - Verify: `node --experimental-strip-types --test ts/adapters/svelte/test-import.ts && node --experimental-strip-types --test ts/adapters/vue/test-import.ts && node --experimental-strip-types --test ts/adapters/tokens/test-import.ts && pnpm check`
- [ ] 5.2 **Gate:** the registry gate stays green with the three lanes
      registered; the projections' `NOT PROVEN` lines (real-world files
      beyond the fixtures, user verdicts) are printed, never implied green.
  - Verify: `bash -lc 'grep -q "svelte" ts/adapters/registry.ts && grep -q "vue" ts/adapters/registry.ts && grep -q "tokens" ts/adapters/registry.ts'`
