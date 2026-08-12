//! apps/rung-10/test.ts — the published-artifact rung, red-first repro
//! (openspec/changes/rung-10/specs/pack/spec.md §6 — the round-trip gate).
//! The falsifiable claim: a person publishes the same project version twice
//! and receives the same bytes; the running artifact is the preview, not a
//! second drawing of it; version is document data, never a caller-spelled
//! literal; the manifest is pinned by a fingerprint of the canonical log;
//! and every refused pack changes zero bytes and names the construct.
//!
//! The seven clauses of spec §6 each map to one test below:
//!   1. version is read from the document; a caller-spelled version refuses
//!   2. same project version -> byte-identical artifact, proven twice plus
//!      a pinned fingerprint (the relay's RELAY_FINGERPRINT method)
//!   3. the unpacked artifact's log folds to the previewed state
//!   4. a drifted artifact refuses by name (tampered log byte ->
//!      fingerprint mismatch; wrong preview -> preview drift)
//!   5. a host page built from the unpacked artifact alone serves the
//!      emitted files and assets
//!   6. every refusal changes zero bytes and names the construct; the four
//!      existing seam refusals still fire on their constructs
//!   7. a reload of the artifact replays byte-identically and boots clean
//!
//! RED NOW: `./document.ts`, `./pack.ts`, `./runtime.ts` do not exist yet —
//! this file fails at import, the failing repro precedes the fix.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initWasm, foldEvents } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { buildLandingDocument, VERSION_PATH } from './document.ts';
import { packPinned, unpackPinned, previewDrift, buildHostPage, versionFromState } from './pack.ts';
import { runPublishRoundTrip, assetsForDocument } from './runtime.ts';

/** The independent seed (RELAY_FINGERPRINT method): this exact fingerprint
 *  is asserted on the same leg, so the pack cannot drift and still pass.
 *  Pinned at the first green run of the frozen demo document. */
const PINNED_FINGERPRINT = 'f899d99e3c4e930c696427f10a275513329596decd691aba2fcc1235299f7294';

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  return a.byteLength === b.byteLength && a.every((value, index) => b[index] === value);
}

const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes);

function concat(...parts: readonly Uint8Array[]): Uint8Array {
  const size = parts.reduce((sum, part) => sum + part.byteLength, 0);
  const out = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.byteLength;
  }
  return out;
}

test('rung10 clause 1: version is document data; a caller-spelled version refuses by name', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  assert.equal(doc.version, '0.1.0', 'the document carries the version');
  assert.equal(validateState(doc.state), null, 'the demo document is grammar-valid by construction');
  assert.equal(versionFromState(doc.state), '0.1.0', 'the version is read from the folded state');
  assert.ok(Object.keys(doc.state[VERSION_PATH] ?? {}).length > 0, 'the version lives in the log');
  const spelled = packPinned({
    projectId: 'demo',
    target: 'react',
    log: doc.log,
    assets: {},
    spelledVersion: '9.9.9',
  });
  assert.equal(spelled.refusal?.rule, 'publish_version_not_document_data', 'a caller-spelled version refuses by name');
  assert.equal(spelled.bytes.byteLength, 0, 'a caller-spelled version packs zero bytes');
});

test('rung10 clause 2: same project version packs byte-identical, proven twice + pinned fingerprint', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  const first = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: {} });
  const second = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: {} });
  assert.equal(first.refusal, null, 'the demo document packs without refusal');
  assert.ok(first.bytes.byteLength > 0, 'the pack is not empty');
  assert.ok(bytesEqual(first.bytes, second.bytes), 'same inputs -> same bytes (assertion one)');
  const unpacked = unpackPinned(first.bytes);
  assert.equal(unpacked.manifest.fingerprint, PINNED_FINGERPRINT, 'the pinned fingerprint holds (assertion two)');
});

test('rung10 clause 3: the unpacked log folds to the previewed state (fold equality)', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  const preview = doc.state;
  const packed = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: assetsForDocument(doc) });
  const unpacked = unpackPinned(packed.bytes);
  assert.deepEqual(foldEvents(unpacked.log), preview, 'fold(unpacked.log) === preview');
  assert.equal(previewDrift(preview, unpacked), null, 'no drift between preview and artifact');
  const fresh = emitReactFiles(preview, 'box/hero');
  for (const file of fresh) {
    assert.ok(unpacked.assets[file.path] !== undefined, `${file.path} is carried by the artifact`);
    assert.equal(text(unpacked.assets[file.path]!), file.body, `${file.path} is the preview's own drawing`);
  }
});

test('rung10: the emitted projection is deterministic — same state emits the same asset bytes', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  const first = assetsForDocument(doc);
  const second = assetsForDocument(doc);
  assert.deepEqual(Object.keys(first).toSorted(), Object.keys(second).toSorted(), 'the same file set is emitted');
  for (const path of Object.keys(first)) {
    assert.ok(bytesEqual(first[path]!, second[path]!), `${path} emits byte-identically`);
  }
});

test('rung10 clause 4: a drifted artifact refuses by name (fingerprint mismatch, preview drift)', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  const packed = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: {} });
  assert.equal(packed.refusal, null);
  const unpacked = unpackPinned(packed.bytes);
  const logOffset = 12 + unpacked.manifestBytesLength;
  const tamperAt = logOffset + unpacked.log.indexOf('hero/title');
  const tampered = packed.bytes.slice();
  tampered[tamperAt] = tampered[tamperAt]! ^ 0xff;
  assert.throws(() => unpackPinned(tampered), /publish_fingerprint_mismatch/, 'a tampered log byte refuses by name');
  const wrongPreview = { ...doc.state, 'hero/title': { ...doc.state['hero/title'], value: 1 } };
  assert.equal(previewDrift(wrongPreview, unpacked)?.rule, 'publish_preview_drift', 'a wrong preview refuses by name');
});

test('rung10 clause 5: a host page built from the unpacked artifact alone serves emitted files and assets', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  const packed = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: assetsForDocument(doc) });
  const unpacked = unpackPinned(packed.bytes);
  const host = buildHostPage(unpacked);
  assert.match(host.indexHtml, /<!doctype html>/, 'the host page is a document');
  for (const asset of unpacked.manifest.assets) {
    assert.ok(host.indexHtml.includes(asset.path), `index.html references ${asset.path}`);
    assert.ok(host.files[asset.path] !== undefined, `${asset.path} is served from the artifact alone`);
  }
  assert.ok(Object.keys(host.files).length >= 1, 'the artifact serves at least the emitted files');
});

test('rung10 clause 6: every refusal changes zero bytes and names the construct; the seam refusals fire', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  const packed = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: {} });
  assert.equal(packed.refusal, null);
  const good = packed.bytes;
  assert.throws(() => unpackPinned(new Uint8Array([1, 2, 3, 4])), /publish_invalid_header/);
  assert.throws(() => unpackPinned(concat(good.slice(0, 4), new Uint8Array([0, 0, 0, 99]), new Uint8Array([0, 0, 0, 1]))), /publish_truncated/);
  const truncatedManifest = concat(good.slice(0, 4), new Uint8Array([0, 0, 0, 9]), new Uint8Array([0, 0, 0, 1]));
  assert.throws(() => unpackPinned(truncatedManifest), /publish_truncated/);
  const malformedManifest = concat(
    good.slice(0, 4),
    new Uint8Array([0, 0, 0, 9]),
    new Uint8Array([0, 0, 0, 1]),
    new Uint8Array(9).fill(0x78),
    new Uint8Array([0x7b]),
  );
  assert.throws(
    () => unpackPinned(malformedManifest),
    /publish_invalid_manifest/,
    'a well-sized non-JSON manifest refuses by name, never a raw SyntaxError',
  );
  assert.throws(() => unpackPinned(concat(good, new Uint8Array([0, 0, 0, 0]))), /publish_unexpected_bytes/);
  const noVersion = packPinned({ projectId: 'demo', target: 'react', log: '', assets: {} });
  assert.equal(noVersion.refusal?.rule, 'publish_version_not_document_data', 'a versionless log refuses by name');
  assert.equal(noVersion.bytes.byteLength, 0, 'a refused pack changes zero bytes');
  const roundTrip = await runPublishRoundTrip({
    projectId: 'demo',
    target: 'react',
    log: doc.log,
    assets: {},
    preview: doc.state,
  });
  const versionStep = roundTrip.steps.find((s) => s.name === 'version-as-data');
  assert.ok(versionStep?.proven, 'the version-as-data step is proven');
  const unpacked = unpackPinned(good);
  assert.equal(unpacked.manifest.runtimeVersion, '0.1.0', 'the manifest carries the document version');
});

test('rung10: a lying artifact\'s asset path cannot break out of the script tag (</script> class)', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  const evil = {
    'x.jsx</script><script>alert(1)</script>y=".jsx': new TextEncoder().encode('export const a = 1;'),
  };
  const packed = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: evil });
  const unpacked = unpackPinned(packed.bytes);
  const host = buildHostPage(unpacked);
  assert.ok(!host.indexHtml.includes('</script><script>alert(1)'), 'the breakout never lands raw in the host page');
  assert.ok(!host.indexHtml.includes('<script type="module" src="./x.jsx</script>'), 'no raw closing tag in the src attribute');
  assert.ok(host.indexHtml.includes('\\u003c/script'), 'the path is escaped at the seam (rung-12 host law)');
});

test('rung10: NOT PROVEN lines are printed, never claimed', () => {
  const lines = [
    'NOT PROVEN: the artifact\'s visual verdict — the face is judged by the user (law §9)',
    'NOT PROVEN: live hosting on a bound device — the artifact hosts mechanically, a network face stays a user gate',
  ];
  for (const line of lines) {
    console.log(`rung 10: ${line}`);
  }
});

test('rung10: runtime.ts carries no dead derivation (audit-10 P3, grep-pinned)', () => {
  const src = readFileSync(new URL('./runtime.ts', import.meta.url), 'utf8');
  assert.ok(!src.includes('void doc'), 'a dead landing-document derivation must not reappear in runtime.ts');
  assert.ok(!src.includes('buildLandingDocument'), 'runtime.ts uses only the LandingDocument type, never the builder');
});

test('rung10 clause 7: reload replays byte-identically and boots clean (T23)', async () => {
  await initWasm();
  const doc = buildLandingDocument();
  const first = packPinned({ projectId: 'demo', target: 'react', log: doc.log, assets: {} });
  const second = unpackPinned(first.bytes);
  const reload = unpackPinned(first.bytes);
  assert.deepEqual(reload.log, second.log, 'reload replays the same log');
  const hostOne = buildHostPage(second);
  const hostTwo = buildHostPage(reload);
  assert.equal(hostOne.indexHtml, hostTwo.indexHtml, 'reload boots the same host page');
  assert.deepEqual(foldEvents(reload.log), doc.state, 'reload folds to the same state');
  assert.equal(new TextDecoder().decode(first.bytes.subarray(0, 4)), 'VPK1', 'the artifact speaks the VPK1 format');
});
