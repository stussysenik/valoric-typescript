# Spec: rung-10 published artifact, the pack contract

The falsifiable claim (proposal, APP-LADDER rung 10): **a person publishes
the same project version twice and receives the same bytes; the running
artifact is the preview, not a second drawing of it; version is document
data, never a caller-spelled literal; the manifest is pinned; and a refused
pack changes zero bytes.** The contract here is the one the build lane must
meet — this file freezes it (proposal §"What is frozen here").

## ADDED Requirements

### Requirement: version is document data

A project's version SHALL live in the document — typed, in the log — and
the pack SHALL read the manifest's `runtimeVersion` from the document,
never spelled by a caller. A project whose version is not document data
SHALL refuse the pack by name. The pack SHALL read the version the way it
reads the log: a read of the folded state through the typed seam, never a
second definition of it. `runtimeVersion: '0.1.0'` SHALL stop being a free
literal at call sites (`ts/launch.ts`, `ts/test-publish.ts` today); the
build lane moves it into the document and the pack SHALL refuse a
caller-spelled version.

#### Scenario: the version is read from the document

- GIVEN a project whose document carries a version, typed, in the log
- WHEN the pack runs
- THEN the manifest's `runtimeVersion` is read from the document, never spelled by a caller

#### Scenario: a caller-spelled version refuses

- GIVEN a project whose version is not document data
- WHEN a caller spells the version at a pack call site
- THEN the pack refuses by name
- AND zero bytes change

### Requirement: the pack is deterministic and pinned

The same project version, log, and assets SHALL pack to identical artifact
bytes twice (asserted twice: same-input equality, plus a pinned fingerprint
of the pack asserted on the same leg — the relay's `RELAY_FINGERPRINT`
method: an independent seed, so the pack cannot drift and still pass). The
manifest SHALL carry a fingerprint of the packed log: an unpack that finds
a fingerprint not matching the log SHALL refuse by name (an unpinned
artifact is a drifted artifact). The fingerprint SHALL be computed from the
canonical log bytes — the same determinism law as the pack itself.

#### Scenario: two publishes, identical bytes

- GIVEN the same project version, log, and assets
- WHEN the pack runs twice
- THEN the artifact bytes are identical
- AND a pinned fingerprint of the pack asserts on the same leg

#### Scenario: an unpinned manifest refuses

- GIVEN a manifest whose fingerprint does not match the packed log
- WHEN the artifact is unpacked
- THEN the unpack refuses by name

### Requirement: preview agreement is a gate

A published artifact SHALL fold, when unpacked, to exactly the state the
preview showed — fold equality SHALL be the gate, never prose. The preview
and the artifact SHALL be the same document read twice (VISION-A4 §3:
projections, never rewrites).

#### Scenario: the unpacked artifact agrees with the preview

- GIVEN a preview state
- WHEN the artifact is published and unpacked
- THEN the unpacked artifact's log folds to exactly the state the preview showed

### Requirement: the artifact is a runnable projection

An unpacked artifact SHALL be runnable from its own bytes: a host page
built from the unpacked artifact alone SHALL serve the emitted files and
assets, with no second model of the document and no regeneration from the
emitted files. The artifact SHALL carry the log, the manifest, the emitted
files, and the assets; the host page SHALL read them from the artifact,
never from the tree.

#### Scenario: the host page reads only the artifact

- GIVEN an unpacked artifact
- WHEN a host page is built from the unpacked artifact alone
- THEN it serves the emitted files and assets
- AND nothing is read from the tree

### Requirement: refusals are named, never guessed

A refused pack SHALL change zero bytes and SHALL name the construct; the
four existing seam refusals SHALL be reused unchanged, and the three new
boundary refusals SHALL be added by the build lane with these names:

| Construct | Refusal |
|---|---|
| A version that is not document data (caller-spelled) | `publish_version_not_document_data` |
| A manifest whose fingerprint does not match the log | `publish_fingerprint_mismatch` |
| A preview that disagrees with the artifact's folded state | `publish_preview_drift` |
| A malformed pack header | `publish_invalid_header` (existing seam law) |
| A truncated pack | `publish_truncated` (existing seam law) |
| A malformed manifest | `publish_invalid_manifest` (existing seam law) |
| Bytes after the declared assets | `publish_unexpected_bytes` (existing seam law) |

#### Scenario: a refused pack is named and byte-neutral

- GIVEN a pack that violates a named contract
- THEN the refusal names the construct
- AND zero bytes change

### Requirement: the round trip closes as the gate

The round trip SHALL close on its gate list: (1) version is read from the
document; a caller-spelled version refuses; (2) same project version →
byte-identical artifact, proven twice + pinned fingerprint; (3) the
unpacked artifact's log folds to the previewed state (fold equality); (4)
the manifest fingerprint matches the unpacked log; a drifted artifact
refuses by name; (5) a host page built from the unpacked artifact alone
serves the emitted files and assets; (6) every refusal above changes zero
bytes and names the construct, and the four existing seam refusals still
fire on their constructs; (7) a reload of the artifact replays
byte-identically and boots clean (T23).

#### Scenario: the gate list holds

- GIVEN a project with a document-carried version
- WHEN the publish round trip runs start to finish
- THEN every gate item passes in order
- AND the refusal and replay laws hold throughout

### Requirement: out-of-scope surfaces are named, not built

The pack SHALL have no accounts, no CDN, no signing, and no hosting seam
(proposal §"What it refuses"; Vercel hosting is the named deferred list,
T26). The log SHALL be the memory — the artifact never regenerates the
document from its files; there SHALL be no second model.

#### Scenario: the artifact never regenerates the document

- GIVEN an unpacked artifact
- WHEN a host page runs it
- THEN the log remains the memory
- AND the artifact never regenerates the document from its files
