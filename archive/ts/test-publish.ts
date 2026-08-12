//! ts/test-publish.ts — the pack seam gate (rung-10, specs/pack/spec.md).
//! The falsifiable claims: the manifest's `runtimeVersion` is read from the
//! folded document — a caller cannot spell it and a versionless document
//! refuses `publish_version_not_document_data` with zero bytes; identical
//! inputs give byte-identical artifacts and the manifest fingerprint pins the
//! log (a drifted artifact refuses `publish_fingerprint_mismatch`); the pack
//! unpacks its own bytes and folds them against the declared preview (drift
//! refuses `publish_preview_drift`); the four existing seam refusals still
//! fire on their constructs.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { initWasm, foldEvents, LogEngine } from './canvas/binding.ts';
import { createPublishArtifact, unpackPublishArtifact } from './publish.ts';
import { importSource } from './adapters/registry.ts';
import { emitReactFiles } from './adapters/react/emit.ts';

/** A journaled version header: the one typed spelling of the project version
 * (rung-10 spec §1) — the same three integer fields every gate journals, at
 * the same path the rung-10 app reads. */
function journalVersion(log: LogEngine): void {
  log.append(1, 'human', 'set', 'meta/version', { major: 0, minor: 1, patch: 0 });
}

/** The pinned fingerprint (rung-10 spec §2): FNV-1a of the fixture's
 * canonical log (meta/version + box/1). A change here is a pack-bytes or
 * log-format break and must be argued for, never re-pasted — the same pin
 * law as core/tests/relay.rs's RELAY_FINGERPRINT. Decimal text: the value
 * exceeds 2^53, so it never rides a number literal. */
const PACK_FINGERPRINT = '5602281840111569524';

function input(overrides: Partial<{ projectId: string; log: string; assets: Record<string, Uint8Array>; preview: ReturnType<typeof foldEvents> }> = {}) {
  const log = new LogEngine();
  journalVersion(log);
  log.append(1000, 'human', 'set', 'box/1', { x: 12, y: 24 });
  const events = log.events();
  log.free();
  return {
    projectId: overrides.projectId ?? 'project-1',
    target: 'web',
    log: overrides.log ?? events,
    assets: overrides.assets ?? {
      'z.svg': new Uint8Array([3, 2, 1]),
      'a.svg': new Uint8Array([1, 2, 3]),
    },
    preview: overrides.preview ?? foldEvents(events),
  };
}

test('publish: identical project inputs produce identical bytes, the manifest carries the document version and the fingerprint', async () => {
  await initWasm();
  const first = createPublishArtifact(input());
  const second = createPublishArtifact(input());
  assert.deepEqual(first, second, 'two packs of one input are byte-identical');

  const unpacked = unpackPublishArtifact(first);
  assert.equal(unpacked.manifest.runtimeVersion, '0.1.0', 'runtimeVersion is read from the document, never spelled');
  assert.equal(unpacked.manifest.fingerprint, PACK_FINGERPRINT, 'the pinned fingerprint holds on the fixture log');
  assert.equal(unpacked.manifest.fingerprint, second ? unpackPublishArtifact(second).manifest.fingerprint : '', 'the fingerprint is identical across identical packs');
  assert.ok(/^\d+$/.test(unpacked.manifest.fingerprint), 'the fingerprint is a stable decimal hash');
});

test('publish: unpacked artifact replays to the source state', async () => {
  await initWasm();
  const packet = input();
  const artifact = createPublishArtifact(packet);

  const unpacked = unpackPublishArtifact(artifact);
  assert.equal(unpacked.manifest.projectId, 'project-1');
  assert.deepEqual(unpacked.assets['a.svg'], new Uint8Array([1, 2, 3]));
  assert.deepEqual(unpacked.assets['z.svg'], new Uint8Array([3, 2, 1]));
  assert.deepEqual(foldEvents(unpacked.log), foldEvents(packet.log));
});

test('publish: a project whose document carries no version refuses by name with zero bytes', async () => {
  await initWasm();
  const log = new LogEngine();
  log.append(1000, 'human', 'set', 'box/1', { x: 12, y: 24 });
  const events = log.events();
  log.free();

  assert.throws(
    () => createPublishArtifact({ projectId: 'p', target: 'web', log: events, assets: {}, preview: foldEvents(events) }),
    /publish_version_not_document_data/,
    'a versionless document refuses the pack by name',
  );
});

test('publish: a drifted artifact — a torn log byte — refuses publish_fingerprint_mismatch', async () => {
  await initWasm();
  const artifact = createPublishArtifact(input());
  const header = 12 + artifact[4]! * 0x1_00_00_00 + artifact[5]! * 0x1_00_00 + artifact[6]! * 0x1_00 + artifact[7]!;
  const logStart = header;
  const logByte = artifact[logStart]!;
  const drifted = new Uint8Array(artifact);
  drifted[logStart] = logByte === 0x7b ? 0x7c : 0x7b;

  assert.throws(
    () => unpackPublishArtifact(drifted),
    /publish_fingerprint_mismatch/,
    'an unpinned artifact is a drifted artifact and refuses by name',
  );
});

test('publish: a preview that disagrees with the packed log refuses publish_preview_drift', async () => {
  await initWasm();
  const log = new LogEngine();
  journalVersion(log);
  log.append(1000, 'human', 'set', 'box/1', { x: 12, y: 24 });
  const events = log.events();
  log.free();

  assert.throws(
    () => createPublishArtifact({
      projectId: 'p',
      target: 'web',
      log: events,
      assets: {},
      preview: { 'box/1': { x: 999 } },
    }),
    /publish_preview_drift/,
    'the artifact is the preview; drift refuses by name',
  );
});

test('publish: a malformed manifest — non-JSON bytes — refuses publish_invalid_manifest, never a raw SyntaxError', async () => {
  await initWasm();
  const artifact = createPublishArtifact(input());
  const view = new DataView(artifact.buffer);
  const manifestLength = view.getUint32(4, false);
  const bad = new Uint8Array(artifact);
  bad[12] = 0x7b;
  bad[13] = 0x7b;

  assert.throws(
    () => unpackPublishArtifact(bad),
    /publish_invalid_manifest/,
    'a manifest that is not JSON refuses by the named rule — an unparseable manifest is a malformed manifest',
  );
  assert.ok(manifestLength > 0, 'the manifest region is real');
});

test('publish: a manifest whose asset rows are not typed refuses publish_invalid_manifest', async () => {
  await initWasm();
  const log = new LogEngine();
  journalVersion(log);
  log.append(1000, 'human', 'set', 'box/1', { x: 12, y: 24 });
  const events = log.events();
  log.free();
  const encoder = new TextEncoder();
  const manifestBytes = encoder.encode(
    JSON.stringify({ format: 1, projectId: 'p', runtimeVersion: '0.1.0', target: 'web', fingerprint: '0', assets: [{ path: 3 }] }),
  );
  const logBytes = encoder.encode(events);
  const artifact = new Uint8Array(12 + manifestBytes.byteLength + logBytes.byteLength);
  artifact.set(new Uint8Array([0x56, 0x50, 0x4b, 0x31]));
  const view = new DataView(artifact.buffer);
  view.setUint32(4, manifestBytes.byteLength, false);
  view.setUint32(8, logBytes.byteLength, false);
  artifact.set(manifestBytes, 12);
  artifact.set(logBytes, 12 + manifestBytes.byteLength);

  assert.throws(
    () => unpackPublishArtifact(artifact),
    /publish_invalid_manifest/,
    'an asset row that is not a typed {path, size} refuses by name',
  );
});

test('publish: constrained React fixture imports, emits, and preserves refusals', async () => {
  await initWasm();
  const source = fs.readFileSync(new URL('./adapters/react/fixtures/page.tsx', import.meta.url), 'utf8');
  const log = new LogEngine();
  let time = 0;
  const imported = importSource(
    (kind, path, fields) => log.append(time++, 'import', kind, path, fields),
    'react',
    source,
    'react/root',
  );

  assert.deepEqual(imported.refusals, []);
  journalVersion(log);
  const files = emitReactFiles(foldEvents(log.events()), 'react/root');
  const assets = Object.fromEntries(files.map((file) => [file.path, new TextEncoder().encode(file.body)]));
  const artifact = createPublishArtifact({
    projectId: 'brownfield',
    target: 'web',
    log: log.events(),
    assets,
    preview: foldEvents(log.events()),
  });
  const unpacked = unpackPublishArtifact(artifact);

  assert.ok(unpacked.assets['react/root.jsx']);
  assert.deepEqual(foldEvents(unpacked.log), foldEvents(log.events()));
  assert.equal(importSource(() => undefined, 'react', '<main><div>text</div></main>', 'react/root').refusals[0]?.construct, 'text');
  log.free();
});
