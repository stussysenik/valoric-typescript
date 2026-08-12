import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { LogEngine, foldEvents, mergeEvents } from './index.ts';
import { readLogFile, writeLogFile } from './store.ts';

function tempLogFile(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'valoric-store-'));
  return path.join(dir, 'events.jsonl');
}

test('durability: append, snapshot, temp-file round trip, reload, fold — byte-identical', () => {
  const log = new LogEngine();
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 10, y: 20 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  log.append(2000, 'golem', 'set', 'box/2', { x: 5 });

  const snapshot = log.events();
  log.free();
  const file = tempLogFile();
  writeLogFile(file, snapshot);

  const reloaded = readLogFile(file);
  assert.equal(reloaded, snapshot, 'the reloaded log must be byte-identical');
  assert.deepEqual(foldEvents(reloaded), foldEvents(snapshot), 'the reloaded log folds to the same state');
  assert.deepEqual(foldEvents(reloaded), { 'box/1': { x: 10, y: 20 }, 'box/2': { x: 5 } });
});

test('durability: a torn final line is skipped, not a crash', () => {
  const log = new LogEngine();
  log.append(1, 'human', 'set', 'a', { x: 1 });
  log.append(2, 'human', 'set', 'a', { x: 2 });
  const whole = log.events();
  log.free();

  const file = tempLogFile();
  // Power loss mid-write: the final line is a truncated JSON fragment.
  const torn = whole + '{"kind":"set","payload":{"fields":{"x":9},"path":"a"}';
  fs.writeFileSync(file, torn);

  const reloaded = readLogFile(file);
  assert.equal(reloaded, whole, 'the torn line is dropped, nothing else');
  assert.deepEqual(foldEvents(reloaded), { a: { x: 2 } });
});

test('durability: two offline files merge to one deterministic log on reload', () => {
  // Machine A's file and machine B's file, both written through the seam.
  const a = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10 } } }),
  ].join('\n') + '\n';
  const b = [
    JSON.stringify({ seq: 0, t: 2000, w: 'golem', kind: 'set', payload: { path: 'box/1', fields: { x: 20 } } }),
  ].join('\n') + '\n';

  const fileA = tempLogFile();
  const fileB = tempLogFile();
  writeLogFile(fileA, a);
  writeLogFile(fileB, b);

  const merged = mergeEvents(readLogFile(fileA), readLogFile(fileB));
  assert.deepEqual(foldEvents(merged), { 'box/1': { x: 20 } }, 'greater t wins after the two files meet');
});
