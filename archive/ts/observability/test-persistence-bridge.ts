import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents, LogEngine } from '../canvas/binding.ts';
import { createPublishArtifact, unpackPublishArtifact } from '../publish.ts';
import { loadDocument, memoryPersistIo, replayLog, saveDocument } from '../persist.ts';

function fixture(): LogEngine {
  const log = new LogEngine();
  log.append(0, 'human', 'set', 'meta/version', { major: 0, minor: 1, patch: 0 });
  log.append(1, 'human', 'set', 'box/1', { x: 12, y: 24, w: 40, h: 30 });
  return log;
}

test('persistence bridge: save, reload, fold, and publish share one canonical log', async () => {
  await initWasm();
  const source = fixture();
  const io = memoryPersistIo();
  await saveDocument(io, source.events());
  const persisted = await loadDocument(io);
  const replayed = new LogEngine();
  replayLog(persisted, replayed);
  assert.equal(replayed.events(), persisted);
  assert.deepEqual(foldEvents(replayed.events()), foldEvents(source.events()));

  const artifact = createPublishArtifact({
    projectId: 'observability',
    target: 'web',
    log: persisted,
    assets: {},
    preview: foldEvents(persisted),
  });
  const unpacked = unpackPublishArtifact(artifact);
  assert.equal(unpacked.log, persisted);
  assert.deepEqual(foldEvents(unpacked.log), foldEvents(persisted));
  source.free();
  replayed.free();
});

test('persistence bridge: invalid canonical input refuses before writing bytes', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const source = fixture();
  await saveDocument(io, source.events());
  const before = await io.read();
  await assert.rejects(() => saveDocument(io, 'not-json\n'), /corrupt_log_line/);
  assert.equal(await io.read(), before, 'a rejected document does not change persisted bytes');
  source.free();
});
