//! ts/publish.ts — the pack seam (rung-10, specs/pack/spec.md). The pack
//! format stays the v0.1.0 log + VPK1 manifest (T1). Version is document
//! data: the manifest's `runtimeVersion` is read from the folded document
//! (meta/version — the same path the rung-10 app journals, apps/rung-10/
//! document.ts) the way the pack reads the log; a caller-spelled version is
//! not representable and a project whose document carries no version refuses
//! `publish_version_not_document_data` with zero bytes. The manifest is
//! pinned: `fingerprint` is FNV-1a over the canonical log bytes (the relay's
//! method); an unpack that finds a fingerprint not matching the log refuses
//! `publish_fingerprint_mismatch` — an unpinned artifact is a drifted
//! artifact. Preview agreement is a gate: the pack unpacks its own bytes and
//! folds the unpacked log against the preview the caller declares; drift
//! refuses `publish_preview_drift` before any artifact escapes. The four
//! existing seam refusals (`publish_invalid_header`/`publish_truncated`/
//! `publish_invalid_manifest`/`publish_unexpected_bytes`) are reused
//! unchanged.

import { canonicalizeLog, foldEvents } from './canvas/binding.ts';
import type { State } from './index.ts';

const MAGIC = new Uint8Array([0x56, 0x50, 0x4b, 0x31]);
const encoder = new TextEncoder();
const decoder = new TextDecoder();

/** The version's home in the folded document (rung-10 spec §1): one node,
 * three integer fields — the same typed seam the pack reads the log with,
 * and the same path apps/rung-10/document.ts journals. */
export const VERSION_PATH = 'meta/version';

/** FNV-1a 64 — the relay's fingerprint method (core/tests/relay.rs), an
 * independent pin from merge.rs's. The pack pins the canonical log with it. */
const FNV_OFFSET = 0xcbf2_9ce4_8422_2325n;
const FNV_PRIME = 0x0000_0100_0000_01b3n;

function fnv1a(bytes: Uint8Array): bigint {
  let hash = FNV_OFFSET;
  for (const byte of bytes) {
    hash = (hash ^ BigInt(byte)) * FNV_PRIME;
    hash &= (1n << 64n) - 1n;
  }
  return hash;
}

/** The document's version as [major, minor, patch], or null when the
 * document carries none. Read from the folded state — never a second
 * definition of it. */
export function documentVersion(state: State): readonly [number, number, number] | null {
  const node = state[VERSION_PATH];
  if (node === undefined) return null;
  const major = node['major'];
  const minor = node['minor'];
  const patch = node['patch'];
  if (major === undefined || minor === undefined || patch === undefined) return null;
  return [major, minor, patch];
}

export interface PublishInput {
  readonly projectId: string;
  readonly target: string;
  readonly log: string;
  readonly assets: Readonly<Record<string, Uint8Array>>;
  /** The state the preview showed. The pack folds its own unpacked bytes
   * against it and refuses `publish_preview_drift` on disagreement — the
   * artifact is the preview, not a second drawing of it (spec §3). */
  readonly preview: State;
}

export interface PublishManifest {
  readonly format: 1;
  readonly projectId: string;
  readonly runtimeVersion: string;
  readonly target: string;
  readonly fingerprint: string;
  readonly assets: readonly { readonly path: string; readonly size: number }[];
}

export interface UnpackedPublish {
  readonly manifest: PublishManifest;
  readonly log: string;
  readonly assets: Readonly<Record<string, Uint8Array>>;
}

function writeU32(view: DataView, offset: number, value: number): void {
  view.setUint32(offset, value, false);
}

function readU32(view: DataView, offset: number): number {
  return view.getUint32(offset, false);
}

function statesEqual(a: State, b: State): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function createPublishArtifact(input: PublishInput): Uint8Array {
  const log = canonicalizeLog(input.log);
  const state = foldEvents(log);
  const version = documentVersion(state);
  if (version === null) {
    throw new Error('publish_version_not_document_data');
  }
  const logBytes = encoder.encode(log);
  const paths = Object.keys(input.assets).toSorted();
  const manifest: PublishManifest = {
    format: 1,
    projectId: input.projectId,
    runtimeVersion: version.join('.'),
    target: input.target,
    fingerprint: fnv1a(logBytes).toString(),
    assets: paths.map((path) => ({ path, size: input.assets[path]?.byteLength ?? 0 })),
  };
  const manifestBytes = encoder.encode(JSON.stringify(manifest));
  const assetBytes = paths.map((path) => input.assets[path] ?? new Uint8Array());
  const size = 12 + manifestBytes.byteLength + logBytes.byteLength + assetBytes.reduce((total, bytes) => total + bytes.byteLength, 0);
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
  const unpacked = unpackPublishArtifact(artifact);
  if (!statesEqual(foldEvents(unpacked.log), input.preview)) {
    throw new Error('publish_preview_drift');
  }
  return artifact;
}

export function unpackPublishArtifact(artifact: Uint8Array): UnpackedPublish {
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
  let manifest: PublishManifest;
  try {
    manifest = JSON.parse(decoder.decode(artifact.subarray(manifestStart, logStart))) as PublishManifest;
  } catch {
    // A manifest region that is not JSON is a malformed manifest — the
    // named rule, never a raw SyntaxError escaping the boundary.
    throw new Error('publish_invalid_manifest');
  }
  if (
    manifest.format !== 1 ||
    !Array.isArray(manifest.assets) ||
    !manifest.assets.every(
      (asset) =>
        typeof asset === 'object' &&
        asset !== null &&
        typeof asset.path === 'string' &&
        asset.path !== '' &&
        typeof asset.size === 'number' &&
        Number.isInteger(asset.size) &&
        asset.size >= 0,
    )
  ) {
    throw new Error('publish_invalid_manifest');
  }
  const logBytes = artifact.subarray(logStart, assetStart);
  if (typeof manifest.fingerprint !== 'string' || manifest.fingerprint !== fnv1a(logBytes).toString()) {
    throw new Error('publish_fingerprint_mismatch');
  }
  const assets: Record<string, Uint8Array> = {};
  let offset = assetStart;
  for (const asset of manifest.assets) {
    if (asset.size < 0 || offset + asset.size > artifact.byteLength) throw new Error('publish_truncated');
    assets[asset.path] = artifact.slice(offset, offset + asset.size);
    offset += asset.size;
  }
  if (offset !== artifact.byteLength) throw new Error('publish_unexpected_bytes');
  return { manifest, log: decoder.decode(logBytes), assets };
}
