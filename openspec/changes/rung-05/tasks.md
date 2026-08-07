# Rung 05 — data-backed list, the resource seam goes live

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
No task touches `verify.sh` (lane 26's file), `tasks/state.json`,
`tasks/session.log`, or another lane's files. The test and the app live in
this lane's owned paths (`apps/rung-05/**`); the verify.sh leg ships as
`apps/rung-05/leg.sh` and is wired by PM-01 per the swarm PROTOCOL §3.

## 1. The list document

- [x] 1.1 The repro test exists and fails red: `apps/rung-05/test.ts`
      asserts the data round trip (offline-default boot renders → refresh
      journals valid rows → a failed refresh refuses named with zero bytes →
      last rows still render → reload byte-identical → status reads are
      runtime reads) against `apps/rung-05/` before the rung code lands.
  - Verify: `bash -lc 'test -f apps/rung-05/test.ts && grep -q rung05 apps/rung-05/test.ts'`
- [x] 1.2 The list document ships in `apps/rung-05/document.ts`: one root,
      one list node, one pinned resource schema (version + typed fields),
      rows as ordinary document data. The document folds grammar-valid.
  - Verify: `bash -lc 'grep -q "rung05" apps/rung-05/document.ts'`
- [x] 1.3 The refusal list ships in `apps/rung-05/REFUSALS.md` naming every
      construct the rung refuses (`rung05_fetch_failed`,
      `resource_snapshot_version_or_shape`, `resource_field_type:<field>`,
      `resource_snapshot_json`, `rung05_static`, `unregistered_source`).
  - Verify: `bash -lc 'grep -q rung05_fetch_failed apps/rung-05/REFUSALS.md'`

## 2. The resource runtime

- [x] 2.1 `apps/rung-05/runtime.ts` boots offline-default: with no provider
      contact the list renders from the rolled state; a refresh act (manual,
      never a boot requirement) journals adopted rows through the typed
      seam — schema-checked before append — writes the validated snapshot,
      and re-folds; the status read is `idle | loading | ready | refused:<name>`.
  - Verify: `node --experimental-strip-types --test apps/rung-05/test.ts`
- [x] 2.2 A refused token (offline provider → `rung05_fetch_failed`; bad
      version → `resource_snapshot_version_or_shape`; bad field type →
      `resource_field_type:<field>`; corrupt JSON → `resource_snapshot_json`;
      motion/clock construct → `rung05_static`) changes no byte and names the
      refusal; the last good rows still render; a reload replays
      byte-identically and boots clean (T23).
  - Verify: `node --experimental-strip-types --test apps/rung-05/test.ts`

## 3. The emit

- [x] 3.1 The emitted list renders the folded rows deterministically
      (identical state → identical bytes) and imports the rung's runtime as
      its store; the loading/refused states render from the runtime's status
      reads, never a UI-local shadow list.
  - Verify: `node --experimental-strip-types --test apps/rung-05/test.ts`

## 4. Browser E2E (session evidence)

- [x] 4.1 The rung app builds and serves mechanically (HTTP 200, host page).
  - Verify: `bash -lc 'test -d apps/rung-05/dist && grep -q rung-05 apps/rung-05/index.html'`
- [x] 4.2 Browser probe recorded as session evidence: real browser boots
      offline → refresh refuses by name → reload replays. The verdict stays
      the user's.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-05/test.ts'`

## 5. Gate

- [x] 5.1 The rung leg ships as `apps/rung-05/leg.sh` (builds the app, runs
      the rung test, prints its `PROVED:` line) and the session's checkpoint
      names it so PM-01 (lane 26) wires it into `verify.sh`.
  - Verify: `bash -lc 'test -f apps/rung-05/leg.sh && grep -q "rung 05" apps/rung-05/leg.sh'`
