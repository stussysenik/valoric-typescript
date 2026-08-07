# rung-10 refusals — the published artifact, and what it refuses

The falsifiable claim (openspec/changes/rung-10/specs/pack/spec.md): **a
person publishes the same project version twice and receives the same
bytes; the running artifact is the preview, not a second drawing of it;
version is document data, never a caller-spelled literal; the manifest is
pinned; and a refused pack changes zero bytes.**

A refused act appends zero bytes and names the construct. The list below is
the complete set this rung recognizes; the four seam refusals keep the
names the pack seam already uses, and the three new boundary refusals were
added by this build lane with these names.

| Construct | Refusal |
|---|---|
| A version that is not document data (caller-spelled, or absent from the folded state) | `publish_version_not_document_data` |
| A manifest whose fingerprint does not match the canonical log | `publish_fingerprint_mismatch` |
| A preview that disagrees with the artifact's folded state | `publish_preview_drift` |
| A malformed pack header (bad magic, too short) | `publish_invalid_header` (seam law, reused) |
| A truncated pack (declared sizes run past the bytes) | `publish_truncated` (seam law, reused) |
| A malformed manifest (bad format, missing fields) | `publish_invalid_manifest` (seam law, reused) |
| Bytes after the declared assets | `publish_unexpected_bytes` (seam law, reused) |

Proven by `node --experimental-strip-types --test apps/rung-10/test.ts`
(8/8: the spec §6 round-trip clauses plus emit determinism and the
artifact-is-the-preview assertion), and `bash apps/rung-10/build.sh`
materializes the served host page from the unpacked artifact alone. NOT
PROVEN: a live host page in a browser — the host page is assembled
byte-deterministically from the artifact, and the visual verdict is the
user's.
