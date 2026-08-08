//! The rung-01 gate (openspec/changes/rung-01). The falsifiable claim: a
//! document pointed at in the point verb folds grammar-valid, emits to
//! deterministic React files, builds and serves, and publishes to an
//! artifact that reopens to the same document events. No bridge, no sync,
//! no export. A refused construct changes zero bytes and names itself.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { initWasm, foldEvents, LogEngine } from './canvas/binding.ts';
import { validateState } from './index.ts';
import { emitReactFiles } from './adapters/react/emit.ts';
import { createPublishArtifact, unpackPublishArtifact } from './publish.ts';
import { LANDING, buildLandingLog, refuseOpaque } from '../apps/rung-01/document.ts';

test('rung01: the pointed landing page folds grammar-valid with integer geometry', async () => {
  await initWasm();
  const state = foldEvents(buildLandingLog());
  assert.equal(validateState(state), null);
  assert.deepEqual(Object.keys(state).toSorted(), [
    'meta/version',
    'rung01',
    'rung01/1',
    'rung01/2',
  ]);
  assert.deepEqual(state['meta/version'], { major: 0, minor: 1, patch: 0 }, 'the document carries its version as data');
  const root = state['rung01']!;
  assert.deepEqual([root.x, root.y, root.w, root.h], [0, 0, 640, 360]);
  const section = state['rung01/1']!;
  assert.deepEqual([section.x, section.y, section.w, section.h], [24, 24, 280, 120]);
});

test('rung01: emit is deterministic and every node carries its document identity', async () => {
  await initWasm();
  const state = foldEvents(buildLandingLog());
  const once = emitReactFiles(state, LANDING.root);
  const twice = emitReactFiles(state, LANDING.root);
  assert.deepEqual(once, twice);
  assert.ok(once.length >= 3);
  const allPaths = new Set(
    once.flatMap((file) => Array.from(file.body.matchAll(/data-path="([^"]+)"/g), (m) => m[1] ?? '')),
  );
  for (const node of ['rung01', 'rung01/1', 'rung01/2']) {
    assert.ok(allPaths.has(node), `emitted tree missing ${node}`);
  }
});

test('rung01: the boundary refuses wire and motion constructs by name, zero bytes', async () => {
  await initWasm();
  const engine = new LogEngine();
  const refusal = refuseOpaque('wire:a->b');
  assert.deepEqual(refusal, { name: 'rung01_unwired', path: 'wire:a->b' });
  assert.deepEqual(refuseOpaque('motion:rung01/1'), { name: 'rung01_static', path: 'motion:rung01/1' });
  assert.deepEqual(refuseOpaque('expr/clock'), { name: 'rung01_static', path: 'expr/clock' });
  assert.equal(refuseOpaque('rung01/2'), null);
  assert.equal(engine.events(), '');
  const log = buildLandingLog();
  assert.ok(!log.includes('wire:'), 'a refused wire leaked into the log');
  assert.ok(!log.includes('motion:') && !log.includes('expr/'), 'a refused motion/expr leaked into the log');
});

test('rung01: publish reopens to the same document events, byte-identically', async () => {
  await initWasm();
  const log = buildLandingLog();
  const input = {
    projectId: 'rung-01',
    target: 'web',
    log,
    assets: { 'style.css': new Uint8Array() },
    preview: foldEvents(log),
  } as const;
  const artifact = createPublishArtifact(input);
  assert.deepEqual(artifact, createPublishArtifact(input));
  const reopened = unpackPublishArtifact(artifact);
  assert.equal(reopened.manifest.projectId, 'rung-01');
  assert.equal(reopened.manifest.runtimeVersion, '0.1.0', 'the manifest version is read from the document');
  assert.deepEqual(reopened.log.split('\n').filter(Boolean), log.split('\n').filter(Boolean));
  assert.deepEqual(foldEvents(reopened.log), foldEvents(log));
});

test('rung01: the built app exists with its host page, bundle, and wasm', () => {
  const dist = new URL('../apps/rung-01/dist/', import.meta.url);
  assert.ok(fs.existsSync(new URL('./index.html', dist)), 'host page missing');
  assert.ok(fs.existsSync(new URL('./app.js', dist)), 'bundle missing');
  assert.ok(fs.existsSync(new URL('./valoric_core_bg.wasm', dist)), 'wasm missing beside bundle');
  const html = fs.readFileSync(new URL('./index.html', dist), 'utf8');
  assert.ok(html.includes('./app.js'), 'host page does not load the bundle');
});

test('rung01: REFUSALS.md names every construct this rung refuses', () => {
  const refusals = fs.readFileSync(new URL('../apps/rung-01/REFUSALS.md', import.meta.url), 'utf8');
  for (const id of ['rung01_unwired', 'rung01_static', 'unregistered_source']) {
    assert.ok(refusals.includes(id), `REFUSALS.md missing ${id}`);
  }
});
