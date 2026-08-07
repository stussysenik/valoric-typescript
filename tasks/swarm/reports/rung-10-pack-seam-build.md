# rung-10 pack build — the seam slice (solo session, 2026-08-07 ~23:20–00:10)

The rung-10 contract (openspec/changes/rung-10, specs/pack/spec.md) is built in
TWO lanes: a live session owns `apps/rung-10/` (its gate 8/8 green on its own
standalone `pack.ts`); this session owns the **seam** the spec names
(`ts/publish.ts`, `ts/launch.ts`, `ts/test-publish.ts`) plus the call-site
migration. The version spelling was reconciled to ONE path during the session
(see §3). Both slices are green; the fingerprint-method divergence is
adjudicated in §4.

## 1. VERDICT

The seam now meets spec §1–§3, §6.1–6.2 and the refusal table: version is
document data, the manifest is pinned, preview agreement is a gate, and every
refused pack changes zero bytes by name. Gates run headless, green:
`ts/test-publish.ts` 8/8, `ts/test-launch.ts` 7/7, `ts/test-launch-checkpoint.ts`
4/4, `ts/test-rung-01.ts` 6/6, media-factory 5/5 + 6/6, workspace 44/44,
gl-rate 5/5. `pnpm check` (oxlint + tsc) is green on every file this session
touched (the remaining lint reds are other live lanes' in-flight files).

## 2. What changed (the seam slice)

- `ts/publish.ts` — `PublishInput.runtimeVersion` is gone (a caller-spelled
  version is not representable). `createPublishArtifact` reads the version
  from the folded document (`meta/version` major/minor/patch) and refuses
  `publish_version_not_document_data` when the document carries none; the
  manifest gains `fingerprint` (FNV-1a of the canonical log bytes, the
  relay's method, core/tests/relay.rs:165); unpack verifies it and refuses
  `publish_fingerprint_mismatch`; the pack unpacks its own bytes and gates
  fold-equality against the declared `preview`, refusing
  `publish_preview_drift`. The four existing seam refusals are unchanged.
- FINDING + FIX (P1-class, lane-25 style): the manifest region's
  `JSON.parse` was unguarded — non-JSON manifest bytes escaped as a raw
  `SyntaxError`, not the named `publish_invalid_manifest`. Fixed in the seam
  (try/catch → named rule) and asset rows are now shape-checked (`{path:
  string, size: int >= 0}`) before any offset math. Red-first tests landed.
- `ts/launch.ts` — both journey legs journal the project version: the prompt
  leg inside the acquire gesture (op count and media-factory's 3-op law
  unchanged), the import leg as its own typed gesture AFTER a successful
  import — a refused import still journals zero bytes (red-first test added).
  The publish step passes `preview: foldEvents(log)` and never spells a
  version.
- `ts/golem/index.ts` — all 20 MOCK_TAPE entries carry `meta/version`
  `{major: 0, minor: 1, patch: 0}`; the two adversarial entries stay invalid
  on their own construct (the rejection leg measures them, unchanged).
- Call-site migration: `apps/launch-demo/runtime.ts` (literal dropped;
  empty-log publish guarded — a refused brief never reaches the pack),
  `apps/rung-01/document.ts` + `main.tsx` + `ts/test-rung-01.ts` (version
  header + node-set assertion), `ts/workspace/shell.ts` (publish button
  catches the named refusal and shows it instead of crashing).
- The `doc`/`meta/version` node never emits (isNode skips it) — the faces
  are unchanged.

## 3. The collision and its reconciliation

`apps/rung-10/` did not exist when this session claimed the lane; a live
session created it minutes later with its own `pack.ts` (version path
`meta/version`, SHA-256 fingerprint, `{bytes, refusal}` API). This session
adopted the live session's version path so both slices read ONE document
field (`meta/version`), and kept the seam's FNV-1a + throwing shape (the
spec's four existing refusals throw; consistency). No file overlap was
touched; the rung app's gate is green on its own bytes.

## 4. Adjudication note for PM-03

- **Two pack layers coexist**: `ts/publish.ts` (FNV-1a) and
  `apps/rung-10/pack.ts` (SHA-256 hex). An artifact packed by one refuses in
  the other (fingerprint mismatch) — the "no second model" tension the spec
  §7 refuses. Recommend ONE implementation: either the app's pack delegates
  to the seam, or the seam adopts the app's result-shaped API. Until then
  the divergence is named, not silent.
- **The app's `unpackPinned` carries the same unguarded manifest
  `JSON.parse`** (apps/rung-10/pack.ts:127) — a malformed manifest escapes
  as SyntaxError there too. Route to the rung-10 build lane (same fix as
  §2).
- **model-contract coupling**: the pack contract change lands BEFORE that
  lane's `live-loop.ts` exists. Its publish-preflight must journal
  `meta/version` (or accept the named refusal) — build ON the new contract,
  and its fixture `FINAL_COUNTER` should gain the version node. Their files
  were not touched (live lane).

## 5. NOT PROVEN

- The rung-10 APP's visual face (its lane's build; user verdict).
- The cumulative `./verify.sh` on a settled tree (PM-01's act; this session
  ran only the focused gates above).
- The seam's FNV-1a vs the app's SHA-256 — which pin is the contract
  (§4, PM-03).
- No browser, screenshot, or visual verification ran (CODEX.md; user-owned).
