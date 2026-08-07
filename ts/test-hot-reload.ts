import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, HistoryEngine, foldEvents } from './canvas/binding.ts';
import { memoryPersistIo, loadDocument, replayLog, rebuildDag, saveDocument } from './persist.ts';
import { settleLastOperation } from './settle.ts';

test('hot reload: 100 mixed settled edits keep fold, counts, and persisted bytes aligned', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  const saves: Promise<void>[] = [];

  for (let i = 0; i < 100; i += 1) {
    const path = i % 2 === 0 ? `box/${i}` : `box/${i - 1}`;
    const fields = i % 2 === 0 ? { x: i, y: i * 2, w: 10, h: 10 } : { x: i * 2, y: i * 3 };
    log.append(i * 3, 'human', 'mark_open', path, {});
    log.append(i * 3 + 1, 'human', 'set', path, fields);
    log.append(i * 3 + 2, 'human', 'mark_close', path, {});
    settleLastOperation(log, hist);
    saves.push(saveDocument(io, log.events()));

    assert.equal(hist.state()[path]?.['x'], fields.x);
  }

  await Promise.all(saves);
  assert.equal((await loadDocument(io)).split('\n').filter(Boolean).length, log.len());

  const persisted = await loadDocument(io);
  assert.deepEqual(hist.state(), foldEvents(persisted));

  const reopenedLog = new LogEngine();
  const reopenedHist = new HistoryEngine();
  replayLog(persisted, reopenedLog);
  rebuildDag(reopenedLog, reopenedHist);
  assert.equal(reopenedLog.len(), log.len());
  assert.deepEqual(reopenedHist.state(), hist.state());

  reopenedHist.free();
  reopenedLog.free();
  hist.free();
  log.free();
});
