import { canonicalizeLog } from './canvas/binding.ts';

const MAGIC = new Uint8Array([0x56, 0x50, 0x4b, 0x31]);
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export interface PublishInput {
  readonly projectId: string;
  readonly runtimeVersion: string;
  readonly target: string;
  readonly log: string;
  readonly assets: Readonly<Record<string, Uint8Array>>;
}

export interface PublishManifest {
  readonly format: 1;
  readonly projectId: string;
  readonly runtimeVersion: string;
  readonly target: string;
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

export function createPublishArtifact(input: PublishInput): Uint8Array {
  const log = encoder.encode(canonicalizeLog(input.log));
  const paths = Object.keys(input.assets).toSorted();
  const manifest: PublishManifest = {
    format: 1,
    projectId: input.projectId,
    runtimeVersion: input.runtimeVersion,
    target: input.target,
    assets: paths.map((path) => ({ path, size: input.assets[path]?.byteLength ?? 0 })),
  };
  const manifestBytes = encoder.encode(JSON.stringify(manifest));
  const assetBytes = paths.map((path) => input.assets[path] ?? new Uint8Array());
  const size = 12 + manifestBytes.byteLength + log.byteLength + assetBytes.reduce((total, bytes) => total + bytes.byteLength, 0);
  const artifact = new Uint8Array(size);
  artifact.set(MAGIC);
  const view = new DataView(artifact.buffer);
  writeU32(view, 4, manifestBytes.byteLength);
  writeU32(view, 8, log.byteLength);
  let offset = 12;
  artifact.set(manifestBytes, offset);
  offset += manifestBytes.byteLength;
  artifact.set(log, offset);
  offset += log.byteLength;
  for (const bytes of assetBytes) {
    artifact.set(bytes, offset);
    offset += bytes.byteLength;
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
  const manifest = JSON.parse(decoder.decode(artifact.subarray(manifestStart, logStart))) as PublishManifest;
  if (manifest.format !== 1 || !Array.isArray(manifest.assets)) throw new Error('publish_invalid_manifest');
  const assets: Record<string, Uint8Array> = {};
  let offset = assetStart;
  for (const asset of manifest.assets) {
    if (asset.size < 0 || offset + asset.size > artifact.byteLength) throw new Error('publish_truncated');
    assets[asset.path] = artifact.slice(offset, offset + asset.size);
    offset += asset.size;
  }
  if (offset !== artifact.byteLength) throw new Error('publish_unexpected_bytes');
  return { manifest, log: decoder.decode(artifact.subarray(logStart, assetStart)), assets };
}
