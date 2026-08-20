import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, coalesceEvents, foldEvents, HistoryEngine, LogEngine } from '../canvas/binding.ts';
import { loadDocument, memoryPersistIo, replayLog, saveDocument } from '../persist.ts';
import { deliverCommand, type StressCommand } from './stress.ts';

function command(index: number): StressCommand {
  return { id: `stress-${index}`, t: index, path: `box/${index}`, fields: { x: index, y: index, w: 40, h: 30 } };
}

test('stress: 100 rapid disjoint commands stay dense and replay byte-identically', async () => {
  await initWasm();
  const log = new LogEngine();
  let seen: readonly string[] = [];
  for (let index = 0; index < 100; index += 1) seen = deliverCommand(log, seen, command(index)).delivered;
  const before = log.events();
  assert.equal(log.len(), 100);
  assert.equal(Object.keys(foldEvents(before)).length, 100);
  const io = memoryPersistIo();
  await saveDocument(io, before);
  const persisted = await loadDocument(io);
  const replayed = new LogEngine();
  replayLog(persisted, replayed);
  assert.equal(replayed.events(), before);
  assert.deepEqual(foldEvents(replayed.events()), foldEvents(before));
  const history = new HistoryEngine();
  for (const op of coalesceEvents(before)) history.commit(op.name, op);
  const current = history.state();
  assert.ok(history.undo() !== null);
  assert.notDeepEqual(history.state(), current);
  assert.ok(history.redo() !== null);
  assert.deepEqual(history.state(), current);
  log.free();
  replayed.free();
  history.free();
});

test('stress: duplicate delivery is refused once and invalid input writes zero events', async () => {
  await initWasm();
  const log = new LogEngine();
  const first = deliverCommand(log, [], command(1));
  const duplicate = deliverCommand(log, first.delivered, command(1));
  const invalid = deliverCommand(log, first.delivered, { ...command(2), path: '' });
  assert.equal(first.accepted, true);
  assert.deepEqual(duplicate.refusal, { rule: 'duplicate_command', path: 'stress-1' });
  assert.deepEqual(invalid.refusal, { rule: 'command_path', path: 'path' });
  assert.equal(log.len(), 1);
  log.free();
});
