# Venues — rungs 13–16, the spec lane

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
This lane is **spec-only** (MANIFEST lane 15): proposal + specs + tasks, no
code. Each venue's build lane opens after its ladder precondition is green
(APP-LADDER "Venues that open after the ladder") and starts from the frozen
spec in this change. No task touches `verify.sh` (lane 26's file),
`tasks/state.json`, `tasks/session.log`, or another lane's files.

## 1. The proposal

- [x] 1.1 `proposal.md` ships: the four venues table (Apple, CAD/BIM,
      Commerce, Hardware), the falsifiable claim (a venue is a view — an
      edit in any verb is the same event on the same document), what it
      refuses (no venue before its rung, no second model, no new toolchain
      language, no unrepresentable import, no hardware before the freeze),
      open questions with draft answers and confidence, and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/venues/proposal.md && grep -qi "no venue before its rung" openspec/changes/venues/proposal.md && grep -q "four venue rungs" openspec/changes/venues/proposal.md'`

## 2. The venue specs (the contracts the build lanes must meet)

- [x] 2.1 `specs/apple/spec.md` ships the venue-13 contract: doc → App
      Intents surface; agent acts through intent on the same log; the
      intent surface is a projection of the folded state, per-device (the
      log is shared); named refusals; round-trip gate clauses; opens only
      after rung 12.
  - Verify: `bash -lc 'test -f openspec/changes/venues/specs/apple/spec.md && grep -q "venue13_unknown_action" openspec/changes/venues/specs/apple/spec.md && grep -q "one gesture" openspec/changes/venues/specs/apple/spec.md'`
- [x] 2.2 `specs/cad/spec.md` ships the venue-14 contract: geometry +
      constraint nodes (the rung-09 matrices extended, no new engine);
      STEP/DWG import with named refusals; the viewport is a projection;
      round-trip gate clauses; opens only after rung 12.
  - Verify: `bash -lc 'test -f openspec/changes/venues/specs/cad/spec.md && grep -q "venue14_unmappable_construct" openspec/changes/venues/specs/cad/spec.md && grep -q "STEP/DWG" openspec/changes/venues/specs/cad/spec.md'`
- [x] 2.3 `specs/commerce/spec.md` ships the venue-15 contract: rendered
      unreal-class site as a published artifact (WebGPU-first), riding the
      rung-10 pack law (pinned, preview-fold-equal); no shadow catalog;
      round-trip gate clauses; opens only after rung 12.
  - Verify: `bash -lc 'test -f openspec/changes/venues/specs/commerce/spec.md && grep -q "venue15_unrenderable_construct" openspec/changes/venues/specs/commerce/spec.md && grep -q "publish_preview_drift" openspec/changes/venues/specs/commerce/spec.md'`
- [x] 2.4 `specs/hardware/spec.md` ships the venue-16 contract: the freeze
      test (format version + replay determinism + corpus, one named suite —
      never a date); a build before the freeze refuses by name; opens only
      after the freeze passes.
  - Verify: `bash -lc 'test -f openspec/changes/venues/specs/hardware/spec.md && grep -q "venue16_not_frozen" openspec/changes/venues/specs/hardware/spec.md && grep -q "corpus" openspec/changes/venues/specs/hardware/spec.md'`
- [x] 2.5 **Gate:** each venue spec names its refusals and its round-trip
      gate clauses, so the venue's build lane can write a red-first test
      before any code lands.
  - Verify: `bash -lc 'test -f openspec/changes/venues/specs/apple/spec.md && test -f openspec/changes/venues/specs/cad/spec.md && test -f openspec/changes/venues/specs/commerce/spec.md && test -f openspec/changes/venues/specs/hardware/spec.md && grep -q "byte-neutral" openspec/changes/venues/specs/apple/spec.md && grep -q "byte-neutral" openspec/changes/venues/specs/cad/spec.md && grep -q "byte-neutral" openspec/changes/venues/specs/commerce/spec.md && grep -q "byte-neutral" openspec/changes/venues/specs/hardware/spec.md'`

## 3. The tasks for the build lanes

- [x] 3.1 `tasks.md` names each venue's build lane slices in order — the
      Apple lane's intent surface, the CAD import lane, the commerce
      renderer + pack, the hardware freeze suite — each with its own
      `Verify:` command, so a build lane opens on tasks it can verify and
      the ladder's `NOT BUILT` lines in `DOCS/VISION-A4.md` flip only when
      a venue's build lane is green, never here.
  - Verify: `bash -lc 'test -f openspec/changes/venues/tasks.md && grep -q "Verify:" openspec/changes/venues/tasks.md && grep -q "rung 12" openspec/changes/venues/tasks.md'`
- [x] 3.2 **Gate:** every build-lane slice names its own `Verify:` command
      and the contracts are frozen here — the venue build lanes start from
      these files.
  - Verify: `bash -lc 'grep -q "Verify:" openspec/changes/venues/tasks.md && grep -q "leg.sh\|checkpoint hand-off" openspec/changes/venues/tasks.md'`

## 4. The build lanes (slices in order, verified later)

Each venue opens only after its ladder precondition is green (rung 12 for
venues 13-15; the freeze suite for venue 16 — the venue-16 first slice
refuses to open by name until the freeze passes) and starts from its frozen
spec in this change. Red first: every venue's first slice is the failing
repro test, before any venue code lands.

### Venue 13 — Apple (opens after rung 12)

- [ ] 13.1 `apps/rung-13/test.ts` exists and fails red against the missing
      modules: it names venue 13, imports the lane's own modules, and every
      round-trip clause in `specs/apple/spec.md` §4 maps to an assertion.
      The gate refuses to open until rung 12 is green.
  - Verify: `bash -lc 'test -f apps/rung-13/test.ts && grep -q venue13 apps/rung-13/test.ts && test -f apps/rung-12/test.ts && test -f apps/rung-12/dist/index.html'`
- [ ] 13.2 The intent declaration: a document node declares an intent — a
      named action, arguments drawn from the folded state, a result set of
      document edits; an intent that is not a document node refuses
      `venue13_intent_not_document_data`; an argument that is not a
      document path refuses `venue13_intent_arg_not_path`; an action
      outside the declared set refuses `venue13_unknown_action`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-13/test.ts && grep -q "venue13_intent_not_document_data" apps/rung-13/REFUSALS.md && grep -q "venue13_intent_arg_not_path" apps/rung-13/REFUSALS.md'`
- [ ] 13.3 The emitted intent surface is deterministic (identical state ->
      identical bytes, twice) and a projection of the folded state — it
      reads fields through the typed seam, holds no parallel document, and
      names its arguments by document path; a surface holding a second
      model refuses `venue13_second_model`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-13/test.ts && grep -q "venue13_second_model" apps/rung-13/REFUSALS.md'`
- [ ] 13.4 An agent act through the intent journals ONE gesture
      (mark_open..mark_close, the standard writer) — the same grammar gate
      a human drag faces; fold(events) equals the declared result; the act
      is undoable across the DAG and undo restores the pre-act state; an
      act that edits outside the intent's declared edits refuses
      `venue13_act_out_of_scope`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-13/test.ts && grep -q "venue13_act_out_of_scope" apps/rung-13/REFUSALS.md'`
- [ ] 13.5 `apps/rung-13/REFUSALS.md` names all six refusals (incl.
      `unregistered_source`, the registry law); a reload replays
      byte-identically and boots clean (T23).
  - Verify: `bash -lc 'grep -q "unregistered_source" apps/rung-13/REFUSALS.md && node --experimental-strip-types --test apps/rung-13/test.ts'`
- [ ] 13.6 The venue app builds and hosts mechanically (HTTP 200, host
      page); the visual verdict is the user's (`NOT RUN: user review
      required`).
  - Verify: `bash -lc 'test -d apps/rung-13/dist && grep -q "rung 13" apps/rung-13/index.html'`
- [ ] 13.7 The venue leg is delivered for PM-01: the test file prints the
      venue's `NOT PROVEN` lines (per-device intent surface on a bound
      relay, visual verdict) and names what the gate did not prove.
  - Verify: `bash -lc 'test -f apps/rung-13/test.ts && grep -q "venue 13" apps/rung-13/test.ts && grep -q "NOT PROVEN" apps/rung-13/test.ts'`

### Venue 14 — CAD/BIM (opens after rung 12)

- [ ] 14.1 `apps/rung-14/test.ts` exists and fails red against the missing
      modules: it names venue 14, imports the lane's own modules, and every
      round-trip clause in `specs/cad/spec.md` §5 maps to an assertion.
      The gate refuses to open until rung 12 is green.
  - Verify: `bash -lc 'test -f apps/rung-14/test.ts && grep -q venue14 apps/rung-14/test.ts && test -f apps/rung-12/test.ts && test -f apps/rung-12/dist/index.html'`
- [ ] 14.2 The import lane: STEP/DWG bytes in, document events out — one
      gesture, mark_open..mark_close, `w:"import"`; identical bytes ->
      identical events, twice; the folded state passes the grammar gate; a
      construct with no document node refuses
      `venue14_unmappable_construct` — nothing dropped, nothing guessed.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-14/test.ts && grep -q "venue14_unmappable_construct" apps/rung-14/REFUSALS.md'`
- [ ] 14.3 The geometry extension: geometry + constraint nodes are ordinary
      document data (the rung-09 equal/proportional/min-max matrices
      extended — the extension is a documented decision in this change's
      record, never a silent schema drift); a geometry node outside the
      extended set refuses `venue14_geometry_kind`; a constraint the solver
      cannot express refuses `rung09_constraint_kind` (shared law).
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-14/test.ts && grep -q "venue14_geometry_kind" apps/rung-14/REFUSALS.md && grep -q "rung09_constraint_kind" apps/rung-14/REFUSALS.md'`
- [ ] 14.4 The viewport is a projection: it renders the folded state
      through the typed seam, never a parallel model (`venue14_second_model`)
      and never a second engine; an edit in the viewport journals the same
      events a point-verb edit uses; a mutation that is not a document
      event refuses `venue14_viewport_mutation`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-14/test.ts && grep -q "venue14_second_model" apps/rung-14/REFUSALS.md && grep -q "venue14_viewport_mutation" apps/rung-14/REFUSALS.md'`
- [ ] 14.5 `apps/rung-14/REFUSALS.md` names all five refusals; a reload
      replays byte-identically and boots clean (T23).
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-14/test.ts && test -f apps/rung-14/REFUSALS.md'`
- [ ] 14.6 The venue app builds and hosts mechanically (HTTP 200, host
      page); the visual verdict is the user's (`NOT RUN: user review
      required`).
  - Verify: `bash -lc 'test -d apps/rung-14/dist && grep -q "rung 14" apps/rung-14/index.html'`
- [ ] 14.7 The venue leg is delivered for PM-01: the test file prints the
      venue's `NOT PROVEN` lines (viewport visual verdict, real-world STEP
      and DWG corpora) and names what the gate did not prove.
  - Verify: `bash -lc 'test -f apps/rung-14/test.ts && grep -q "venue 14" apps/rung-14/test.ts && grep -q "NOT PROVEN" apps/rung-14/test.ts'`

### Venue 15 — Commerce (opens after rung 12)

- [ ] 15.1 `apps/rung-15/test.ts` exists and fails red against the missing
      modules: it names venue 15, imports the lane's own modules, and every
      round-trip clause in `specs/commerce/spec.md` §4 maps to an
      assertion. The gate refuses to open until rung 12 is green.
  - Verify: `bash -lc 'test -f apps/rung-15/test.ts && grep -q venue15 apps/rung-15/test.ts && test -f apps/rung-12/test.ts && test -f apps/rung-12/dist/index.html'`
- [ ] 15.2 The storefront document: products, pricing, layout, motion fold
      to grammar-valid state; the emitted site is deterministic (identical
      state -> identical bytes, twice) and renders the folded state — no
      shadow catalog (`venue15_second_model`), no server round trip for the
      render, and a render that reads anything but the folded state refuses
      `venue15_render_dependency`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-15/test.ts && grep -q "venue15_second_model" apps/rung-15/REFUSALS.md && grep -q "venue15_render_dependency" apps/rung-15/REFUSALS.md'`
- [ ] 15.3 The site publishes through the rung-10 pack seam, verbatim:
      byte-identical for the same project version, fingerprint-pinned
      (`publish_fingerprint_mismatch` shared law), preview-fold-equal
      (`publish_preview_drift` shared law); a storefront construct the
      renderer cannot express refuses `venue15_unrenderable_construct`,
      never silently approximated.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-15/test.ts && grep -q "venue15_unrenderable_construct" apps/rung-15/REFUSALS.md && grep -q "publish_preview_drift" apps/rung-15/REFUSALS.md'`
- [ ] 15.4 Motion stays the closed easing set: the rendered site's
      animations are a read of the document's motion tokens; a reload
      replays byte-identically and boots clean (T23).
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-15/test.ts && test -f apps/rung-15/REFUSALS.md'`
- [ ] 15.5 The venue app builds and hosts mechanically (HTTP 200, host
      page); the visual verdict is the user's (`NOT RUN: user review
      required`).
  - Verify: `bash -lc 'test -d apps/rung-15/dist && grep -q "rung 15" apps/rung-15/index.html'`
- [ ] 15.6 The venue leg is delivered for PM-01: the test file prints the
      venue's `NOT PROVEN` lines (WebGPU rendering verdict, real storefront
      corpora) and names what the gate did not prove.
  - Verify: `bash -lc 'test -f apps/rung-15/test.ts && grep -q "venue 15" apps/rung-15/test.ts && grep -q "NOT PROVEN" apps/rung-15/test.ts'`

### Venue 16 — Hardware (opens only after the freeze passes)

- [ ] 16.1 The freeze suite ships and runs as ONE named property test
      (`apps/rung-16/freeze.ts` + `apps/rung-16/test-freeze.ts`): the
      v0.1.0 fixture parses at every release boundary, replay determinism
      holds (`replay(shuffle(events)) == replay(events)` and reload
      byte-identity over the corpus), and the corpus replays byte-
      identical — the suite is a property gate, never a date. A build
      before the freeze refuses `venue16_not_frozen` by name.
  - Verify: `bash -lc 'test -s apps/rung-16/test-freeze.ts && grep -q "venue16_not_frozen" apps/rung-16/REFUSALS.md && node --experimental-strip-types --test apps/rung-16/test-freeze.ts'`
- [ ] 16.2 The first rung shape (only after the freeze): the document emits
      the data a device needs; the emitted data is deterministic and a
      projection of the folded state (`venue16_emission_drift` refuses a
      drifted emission); a device that must add a node kind refuses
      `venue16_schema_edit`; a device holding a second model refuses
      `venue16_second_model`.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-16/test-freeze.ts && grep -q "venue16_emission_drift" apps/rung-16/REFUSALS.md && grep -q "venue16_schema_edit" apps/rung-16/REFUSALS.md'`
- [ ] 16.3 `apps/rung-16/REFUSALS.md` names all four refusals; a reload
      replays byte-identically and boots clean (T23).
  - Verify: `bash -lc 'grep -q "venue16_second_model" apps/rung-16/REFUSALS.md && node --experimental-strip-types --test apps/rung-16/test-freeze.ts'`
- [ ] 16.4 The venue leg is delivered for PM-01: the test file prints the
      venue's `NOT PROVEN` lines (physical embodiment, real device
      corpora) and names what the gate did not prove.
  - Verify: `bash -lc 'test -f apps/rung-16/test-freeze.ts && grep -q "venue 16" apps/rung-16/test-freeze.ts && grep -q "NOT PROVEN" apps/rung-16/test-freeze.ts'`
