# Tasks: media-factory

The build lane for the media workbench (openspec/changes/media-factory/proposal.md,
specs/media-factory/spec.md). The falsifiable claim, per the spec: one brief walks
chat -> generate -> inspect -> edit -> review -> publish -> reopen as typed stage
metadata over the journey's own log, and every unimplemented media stage is named
`NOT PROVEN`, never simulated.

- [x] 1.1 `apps/media-factory/roundtrip.ts` ships the generated-project round-trip
      fixture: `runMediaRoundTrip` walks chat -> generate -> inspect -> edit ->
      review -> publish -> reopen, every stage proven or refused by name, and the
      gate (apps/media-factory/test-media-factory.ts) is red-first — it fails
      against the missing modules before they exist.
  - Verify: `node --experimental-strip-types --test apps/media-factory/test-media-factory.ts`
- [x] 2.1 `apps/media-factory/stages.ts` ships typed stage metadata and refusal
      paths as a projection over the journey's own report and log: a session
      carries a named stage, a source document head, and a typed proposal result
      (accepted op id or a refusal naming its path and rule). The canonical log
      stays the only state model — nothing in the report writes to it.
  - Verify: `bash -lc 'grep -q "MediaStageName" apps/media-factory/stages.ts && grep -q "sourceHead" apps/media-factory/stages.ts && node --experimental-strip-types --test apps/media-factory/test-media-factory.ts'`
- [x] 3.1 The launch workbench status rail reads the round-trip report: one row
      per media stage (PROVED or the refusal rule), the destination stages
      (ingest, editorial, graphics, audio, review, playout, archive, rights,
      quality control) named `NOT PROVEN`, and the built workbench serves.
  - Verify: `bash -lc 'grep -q "stage-rail" apps/launch-demo/main.tsx && test -s apps/launch-demo/dist/app.js && node --experimental-strip-types --test apps/media-factory/test-media-factory.ts'`
- [x] 4.1 DOCS/MEDIA-FACTORY.md records the codec, rights, storage, and throughput
      boundaries after the first generated-project round trip — each a named
      `NOT PROVEN` boundary with its falsifying experiment, not a roadmap.
  - Verify: `bash -lc 'grep -q "codec" DOCS/MEDIA-FACTORY.md && grep -q "throughput" DOCS/MEDIA-FACTORY.md'`
- [x] 5.1 Serve the media workbench and stop: the served page is handed to the
      user with the visual verdict `NOT PROVEN` (Face Law — the page is judged by
      the user, never self-certified).
  - Verify: `bash -lc 'curl -sf -o /dev/null http://localhost:4193/ && grep -q "stage-rail" apps/launch-demo/dist/app.js'`
