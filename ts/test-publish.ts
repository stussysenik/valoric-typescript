import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { initWasm, foldEvents, LogEngine } from './canvas/binding.ts';
import { createPublishArtifact, unpackPublishArtifact } from './publish.ts';
import { importSource } from './adapters/registry.ts';
import { emitReactFiles } from './adapters/react/emit.ts';

test('publish: identical project inputs produce identical bytes', async () => {
  await initWasm();
  const log = new LogEngine();
  log.append(1000, 'human', 'set', 'box/1', { x: 12, y: 24 });

  const input = {
    projectId: 'project-1',
    runtimeVersion: '0.1.0',
    target: 'web',
    log: log.events(),
    assets: {
      'z.svg': new Uint8Array([3, 2, 1]),
      'a.svg': new Uint8Array([1, 2, 3]),
    },
  } as const;

  assert.deepEqual(createPublishArtifact(input), createPublishArtifact(input));
  log.free();
});

test('publish: unpacked artifact replays to the source state', async () => {
  await initWasm();
  const log = new LogEngine();
  log.append(1000, 'human', 'set', 'box/1', { x: 12, y: 24 });
  const artifact = createPublishArtifact({
    projectId: 'project-1',
    runtimeVersion: '0.1.0',
    target: 'web',
    log: log.events(),
    assets: { 'main.svg': new Uint8Array([7, 8]) },
  });

  const unpacked = unpackPublishArtifact(artifact);
  assert.equal(unpacked.manifest.projectId, 'project-1');
  assert.deepEqual(unpacked.assets['main.svg'], new Uint8Array([7, 8]));
  assert.deepEqual(foldEvents(unpacked.log), foldEvents(log.events()));
  log.free();
});

test('publish: constrained React fixture imports, emits, and preserves refusals', async () => {
  await initWasm();
  const source = fs.readFileSync('ts/adapters/react/fixtures/page.tsx', 'utf8');
  const log = new LogEngine();
  let time = 0;
  const imported = importSource(
    (kind, path, fields) => log.append(time++, 'import', kind, path, fields),
    'react',
    source,
    'react/root',
  );

  assert.deepEqual(imported.refusals, []);
  const files = emitReactFiles(foldEvents(log.events()), 'react/root');
  const assets = Object.fromEntries(files.map((file) => [file.path, new TextEncoder().encode(file.body)]));
  const artifact = createPublishArtifact({
    projectId: 'brownfield',
    runtimeVersion: '0.1.0',
    target: 'web',
    log: log.events(),
    assets,
  });
  const unpacked = unpackPublishArtifact(artifact);

  assert.ok(unpacked.assets['react/root.jsx']);
  assert.deepEqual(foldEvents(unpacked.log), foldEvents(log.events()));
  assert.equal(importSource(() => undefined, 'react', '<main><div>text</div></main>', 'react/root').refusals[0]?.construct, 'text');
  log.free();
});
