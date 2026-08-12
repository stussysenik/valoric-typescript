//! apps/rung-10/pack.ts — the pinned pack layer (spec §1–§5).
//! The pack reads the version from the folded state — never from a caller —
//! and refuses by name when the version is not document data. The manifest
//! carries a fingerprint of the canonical log (the relay's RELAY_FINGERPRINT
//! method: an independent seed, asserted on the same leg). The four existing
//! seam refusals keep their names and fire on their constructs; the three
//! new boundary refusals are named here. A refused pack is zero bytes plus a
//! named refusal — never a partial artifact.

import { createHash } from 'node:crypto';
import { canonicalizeLog, foldEvents } from '../../ts/canvas/binding.ts';
import type { State } from '../../ts/index.ts';
import { documentVersion } from './document.ts';

export interface PinnedPack {
  readonly bytes: Uint8Array;
  readonly refusal: { readonly rule: string; readonly path: string } | null;
}

export interface PinnedManifest {
  readonly format: 1;
  readonly projectId: string;
  readonly runtimeVersion: string;
  readonly target: string;
  readonly fingerprint: string;
  readonly assets: readonly { readonly path: string; readonly size: number }[];
}

export interface UnpackedPinned {
  readonly manifest: PinnedManifest;
  readonly manifestBytesLength: number;
  readonly log: string;
  readonly state: State;
  readonly assets: Readonly<Record<string, Uint8Array>>;
}

export interface PackInput {
  readonly projectId: string;
  readonly target: string;
  readonly log: string;
  readonly assets: Readonly<Record<string, Uint8Array>>;
  /** A test-only seam: any caller-spelled version is refused by name. The
   *  pack's real signature has no version — it reads the document. */
  readonly spelledVersion?: string;
}

const MAGIC = new Uint8Array([0x56, 0x50, 0x4b, 0x31]); // "VPK1"
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function refusal(rule: string, path: string): PinnedPack {
  return { bytes: new Uint8Array(0), refusal: { rule, path } };
}

/** The independent seed: SHA-256 of the canonical log bytes, hex. */
export function logFingerprint(canonicalLog: string): string {
  return createHash('sha256').update(canonicalLog, 'utf8').digest('hex');
}

/** The version, read the way the log is read — from the folded state. */
export function versionFromState(state: State): string | null {
  return documentVersion(state);
}

function writeU32(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value, false);
}

function readU32(view: DataView, offset: number): number {
  return view.getUint32(offset, false);
}

/** Packs one project: version from the document, log pinned by fingerprint,
 *  assets in sorted path order. Same inputs -> same bytes, always. */
export function packPinned(input: PackInput): PinnedPack {
  if (input.spelledVersion !== undefined) {
    return refusal('publish_version_not_document_data', 'version');
  }
  const state = foldEvents(input.log);
  const runtimeVersion = versionFromState(state);
  if (runtimeVersion === null) return refusal('publish_version_not_document_data', 'meta/version');
  const canonical = canonicalizeLog(input.log);
  const fingerprint = logFingerprint(canonical);
  const paths = Object.keys(input.assets).toSorted();
  const manifest: PinnedManifest = {
    format: 1,
    projectId: input.projectId,
    runtimeVersion,
    target: input.target,
    fingerprint,
    assets: paths.map((path) => ({ path, size: input.assets[path]?.byteLength ?? 0 })),
  };
  const manifestBytes = encoder.encode(JSON.stringify(manifest));
  const logBytes = encoder.encode(canonical);
  const assetBytes = paths.map((path) => input.assets[path] ?? new Uint8Array());
  const size = 12 + manifestBytes.byteLength + logBytes.byteLength + assetBytes.reduce((sum, bytes) => sum + bytes.byteLength, 0);
  const artifact = new Uint8Array(size);
  artifact.set(MAGIC);
  const view = new DataView(artifact.buffer);
  writeU32(view, 4, manifestBytes.byteLength);
  writeU32(view, 8, logBytes.byteLength);
  let offset = 12;
  artifact.set(manifestBytes, offset);
  offset += manifestBytes.byteLength;
  artifact.set(logBytes, offset);
  offset += logBytes.byteLength;
  for (const bytes of assetBytes) {
    artifact.set(bytes, offset);
    offset += bytes.byteLength;
  }
  return { bytes: artifact, refusal: null };
}

/** Unpacks and verifies one artifact: header, truncation, manifest shape,
 *  trailing bytes, then the pinned fingerprint of the embedded log. */
export function unpackPinned(artifact: Uint8Array): UnpackedPinned {
  if (artifact.byteLength < 12 || !MAGIC.every((value, index) => artifact[index] === value)) {
    throw new Error('publish_invalid_header');
  }
  const view = new DataView(artifact.buffer, artifact.byteOffset, artifact.byteLength);
  const manifestLength = readU32(view, 4);
  const logLength = readU32(view, 8);
  const manifestStart = 12;
  const logStart = manifestStart + manifestLength;
  const assetStart = logStart + logLength;
  if (assetStart > artifact.byteLength) throw new Error('publish_truncated');
  let manifest: PinnedManifest;
  try {
    manifest = JSON.parse(decoder.decode(artifact.subarray(manifestStart, logStart))) as PinnedManifest;
  } catch {
    // A manifest region that is not JSON is a malformed manifest — the
    // named rule, never a raw SyntaxError escaping the boundary (the
    // canonical twin's guard, ts/publish.ts).
    throw new Error('publish_invalid_manifest');
  }
  if (manifest.format !== 1 || !Array.isArray(manifest.assets) || typeof manifest.fingerprint !== 'string') {
    throw new Error('publish_invalid_manifest');
  }
  const log = decoder.decode(artifact.subarray(logStart, assetStart));
  const canonical = canonicalizeLog(log);
  if (logFingerprint(canonical) !== manifest.fingerprint) throw new Error('publish_fingerprint_mismatch');
  const assets: Record<string, Uint8Array> = {};
  let offset = assetStart;
  for (const asset of manifest.assets) {
    if (asset.size < 0 || offset + asset.size > artifact.byteLength) throw new Error('publish_truncated');
    assets[asset.path] = artifact.slice(offset, offset + asset.size);
    offset += asset.size;
  }
  if (offset !== artifact.byteLength) throw new Error('publish_unexpected_bytes');
  return { manifest, manifestBytesLength: manifestLength, log, state: foldEvents(log), assets };
}

/** Preview agreement is a gate: fold equality, never prose (spec §3). */
export function previewDrift(
  preview: State,
  unpacked: UnpackedPinned,
): { readonly rule: string; readonly path: string } | null {
  return JSON.stringify(preview) === JSON.stringify(unpacked.state)
    ? null
    : { rule: 'publish_preview_drift', path: 'preview' };
}

/** Escape one HTML-attribute value so a lying artifact's bytes can never
 *  close a tag: `<` `>` `"` are escaped (the rung-12 host law — a document
 *  path or title interpolated raw could break out of the script block). */
function escapeHtml(value: string): string {
  return value.replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/"/g, '\\u0022');
}

/** The runnable projection (spec §4): a host page built from the unpacked
 *  artifact alone — index.html plus the emitted files served from the
 *  artifact's own bytes. No tree reads, no second model. */
export function buildHostPage(unpacked: UnpackedPinned): {
  readonly indexHtml: string;
  readonly files: Readonly<Record<string, string>>;
} {
  const files: Record<string, string> = {};
  for (const asset of unpacked.manifest.assets) {
    files[asset.path] = decoder.decode(unpacked.assets[asset.path] ?? new Uint8Array());
  }
  const scriptTags = unpacked.manifest.assets
    .filter((asset) => asset.path.endsWith('.tsx') || asset.path.endsWith('.jsx'))
    .map((asset) => `    <script type="module" src="./${escapeHtml(asset.path)}"></script>`)
    .join('\n');
  const indexHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(unpacked.manifest.projectId)} ${escapeHtml(unpacked.manifest.runtimeVersion)}</title>
</head>
<body>
  <div id="root"></div>
${scriptTags}
</body>
</html>
`;
  return { indexHtml, files };
}

/** Byte equality — the artifact's determinism law, asserted directly. */
export function packBytesAreEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.byteLength === b.byteLength && a.every((value, index) => b[index] === value);
}
