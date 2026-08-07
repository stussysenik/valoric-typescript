# Rung 10 — published artifact, the spec lane

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
This lane is **spec-only** (MANIFEST lane 11): proposal + specs + tasks, no
code. The build is a later lane and must start from this frozen contract.
No task touches `verify.sh` (lane 26's file), `tasks/state.json`,
`tasks/session.log`, or another lane's files.

## 1. The proposal

- [x] 1.1 `proposal.md` ships: the ladder gate line quoted as the contract
      ("same project version → byte-identical publish; artifact state
      agrees with preview"), the falsifiable claim, what the current seam
      does not yet prove (verified read-only against `ts/publish.ts`), what
      is frozen, what it refuses, and what closes it.
  - Verify: `bash -lc 'test -f openspec/changes/rung-10/proposal.md && grep -q "byte-identical publish" openspec/changes/rung-10/proposal.md && grep -q "RELAY_FINGERPRINT" openspec/changes/rung-10/proposal.md'`

## 2. The spec (the contract the build lane must meet)

- [x] 2.1 `specs/pack/spec.md` ships the pack contract: version is document
      data (never a caller-spelled literal), deterministic pack pinned by
      fingerprint (proven twice + independent seed, the relay's
      `RELAY_FINGERPRINT` method), preview agreement is fold-equality,
      the artifact is a runnable projection, the refusal list, and the
      round-trip gate clauses.
  - Verify: `bash -lc 'test -f openspec/changes/rung-10/specs/pack/spec.md && grep -q "publish_version_not_document_data" openspec/changes/rung-10/specs/pack/spec.md && grep -q "fold equality" openspec/changes/rung-10/specs/pack/spec.md'`
- [x] 2.2 The spec names every refusal the build lane must implement:
      `publish_version_not_document_data`, `publish_fingerprint_mismatch`,
      `publish_preview_drift`, plus the four existing seam refusals reused
      unchanged (`publish_invalid_header`, `publish_truncated`,
      `publish_invalid_manifest`, `publish_unexpected_bytes`).
  - Verify: `bash -lc 'test -f openspec/changes/rung-10/specs/pack/spec.md && grep -q "publish_preview_drift" openspec/changes/rung-10/specs/pack/spec.md && grep -q "publish_unexpected_bytes" openspec/changes/rung-10/specs/pack/spec.md'`
- [x] 2.3 **Gate:** the spec's round-trip clauses are testable red-first
      against the build lane's gate — every clause maps to an assertion the
      build lane can write before code lands, and the out-of-scope list is
      named (no accounts, CDN, signing, or hosting seam; T26 deferred).
  - Verify: `bash -lc 'test -f openspec/changes/rung-10/specs/pack/spec.md && grep -q "T26" openspec/changes/rung-10/specs/pack/spec.md && grep -q "byte-identical" openspec/changes/rung-10/specs/pack/spec.md'`

## 3. The tasks for the build lane

- [x] 3.1 `tasks.md` names the build lane's slices in order: version-as-data
      (the document carries the version; the pack reads it; a caller-spelled
      version refuses), the pinned pack (fingerprint of the canonical log in
      the manifest; drift refuses by name), preview fold-equality as a gate,
      the runnable host page from the unpacked artifact alone, the refusal
      list, and the round trip (red-first, reload byte-identical, T23 clean
      boot) with a `leg.sh`/checkpoint hand-off to PM-01.
  - Verify: `bash -lc 'test -f openspec/changes/rung-10/tasks.md && grep -q "PM-01" openspec/changes/rung-10/tasks.md && grep -q "publish_fingerprint_mismatch" openspec/changes/rung-10/tasks.md'`
- [x] 3.2 **Gate:** every build-lane slice names its own `Verify:` command
      — the contract is frozen here, the build starts from this file.
  - Verify: `bash -lc 'test -f openspec/changes/rung-10/tasks.md && grep -q "Verify:" openspec/changes/rung-10/tasks.md'`

## 4. The build lane (slices in order, verified later)

The build starts from this frozen contract (specs/pack/spec.md): version is
document data (§1), deterministic pack pinned (§2), preview fold-equality
as the gate (§3), runnable from its own bytes (§4), the seven named
refusals (§5), the seven round-trip clauses (§6). Red first: the first
slice is the failing repro test, before any pack code lands.

- [x] 4.1 `apps/rung-10/test.ts` exists and fails red against the missing
      modules: it names rung 10, imports the rung's own modules, and every
      round-trip clause (§6) maps to an assertion.
  - Verify: `bash -lc 'test -f apps/rung-10/test.ts && grep -q rung10 apps/rung-10/test.ts'`
- [x] 4.2 Version is document data: the pack reads `runtimeVersion` from
      the folded document (a typed read, never a second definition of it);
      a caller-spelled version refuses `publish_version_not_document_data`
      with zero bytes, and `ts/launch.ts` / `ts/test-publish.ts` stop
      carrying the free literal.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-10/test.ts && grep -q "publish_version_not_document_data" apps/rung-10/REFUSALS.md'`
- [x] 4.3 Deterministic pack, pinned: the same project version, log, and
      assets packed twice are byte-identical, asserted twice — the
      same-input equality plus the pinned fingerprint (the relay's
      `RELAY_FINGERPRINT` method, an independent seed); an unpack whose
      manifest fingerprint does not match the log refuses
      `publish_fingerprint_mismatch` by name.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-10/test.ts && grep -q "publish_fingerprint_mismatch" apps/rung-10/REFUSALS.md'`
- [x] 4.4 Preview agreement is a gate: the unpacked artifact's log folds to
      exactly the state the preview showed; a drifted artifact refuses
      `publish_preview_drift` — fold equality, never prose.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-10/test.ts && grep -q "publish_preview_drift" apps/rung-10/REFUSALS.md'`
- [x] 4.5 Runnable projection: a host page built from the unpacked artifact
      alone reads the log, manifest, emitted files, and assets from the
      artifact's own bytes — never from the tree, no regeneration from the
      emitted files.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-10/test.ts'`
- [x] 4.6 The four existing seam refusals still fire on their constructs
      (`publish_invalid_header`, `publish_truncated`,
      `publish_invalid_manifest`, `publish_unexpected_bytes`), a reload of
      the artifact replays byte-identically and boots clean (T23), and
      `apps/rung-10/REFUSALS.md` names all seven refusals.
  - Verify: `bash -lc 'grep -q "publish_truncated" apps/rung-10/REFUSALS.md && node --experimental-strip-types --test apps/rung-10/test.ts'`
- [x] 4.7 The rung app builds and hosts mechanically (HTTP 200, host page);
      the visual verdict is the user's (`NOT RUN: user review required`).
  - Verify: `bash -lc 'test -d apps/rung-10/dist && grep -q "rung 10" apps/rung-10/index.html'`
- [x] 4.8 The rung leg is delivered for PM-01: the test file prints the
      rung's `NOT PROVEN` lines (the artifact's visual verdict, live
      hosting) and names what the gate did not prove.
  - Verify: `bash -lc 'test -f apps/rung-10/test.ts && grep -q "rung 10" apps/rung-10/test.ts && grep -q "NOT PROVEN" apps/rung-10/test.ts'`
