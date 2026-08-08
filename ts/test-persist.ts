import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, HistoryEngine, foldEvents, RefusalError, refusalFromThrown } from './canvas/binding.ts';
import {
  memoryPersistIo,
  localStoragePersistIo,
  pickPersistIo,
  loadDocument,
  saveDocument,
  replayLog,
  rebuildDag,
  DOC_KEY,
  type PersistIo,
} from './persist.ts';

function sampleLog(): string {
  const log = new LogEngine();
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 10, y: 20 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  log.append(2000, 'golem', 'set', 'box/2', { x: 5 });
  const events = log.events();
  log.free();
  return events;
}

test('persistence: save → read → fold — the document survives the seam', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const events = sampleLog();

  await saveDocument(io, events);
  const doc = await loadDocument(io);

  assert.equal(doc, events, 'the canonical bytes are byte-identical');
  assert.deepEqual(foldEvents(doc), { 'box/1': { x: 10, y: 20 }, 'box/2': { x: 5 } });
});

test('persistence: a torn trailing line is dropped by the core, not the seam', async () => {
  await initWasm();
  const events = sampleLog();
  const torn = events + '{"kind":"set","payload":{"fields":{"x":9},"path":"a"}';

  const io = memoryPersistIo(torn);
  const doc = await loadDocument(io);

  assert.equal(doc, events, 'the torn line is dropped, nothing else');
  assert.deepEqual(foldEvents(doc), { 'box/1': { x: 10, y: 20 }, 'box/2': { x: 5 } });
});

test('persistence: no document yet and a failed read are both a first run', async () => {
  await initWasm();
  assert.equal(await loadDocument(memoryPersistIo()), '', 'an empty store is no document');

  const failing: PersistIo = {
    read: async () => {
      throw new Error('no such file');
    },
    write: async () => {},
  };
  assert.equal(await loadDocument(failing), '', 'a failed read is a first run, not a crash');
});

test('persistence: the localStorage binding writes the key the web face reads', async () => {
  await initWasm();
  const storage: Record<string, string> = {};
  const fake: Pick<Storage, 'getItem' | 'setItem'> = {
    getItem: (k) => storage[k] ?? null,
    setItem: (k, v) => {
      storage[k] = v;
    },
  };

  const io = localStoragePersistIo(fake);
  const events = sampleLog();
  await saveDocument(io, events);

  assert.equal(storage[DOC_KEY], events, 'the canonical bytes sit under DOC_KEY');
  assert.deepEqual(foldEvents(await loadDocument(io)), foldEvents(events));
});

test('persistence: replay is byte-identical — a reopened document equals its canonical bytes', async () => {
  await initWasm();
  const doc = sampleLog();

  const engine = new LogEngine();
  replayLog(doc, engine);
  assert.equal(engine.events(), doc, 'replay reassigns seq from the count, so bytes match');
  engine.free();
});

test('persistence: a reopened document renders — the rebuilt DAG equals fold of the log', async () => {
  await initWasm();
  const doc = sampleLog();

  const engine = new LogEngine();
  replayLog(doc, engine);
  const hist = new HistoryEngine();
  rebuildDag(engine, hist);

  assert.deepEqual(hist.state(), foldEvents(doc), 'the rebuilt DAG shows the loaded document');
  const undone = hist.undo();
  assert.ok(undone, 'undo works across the reopen boundary');
  hist.free();
  engine.free();
});

test('persistence: a log the grammar refuses boots with a named refusal, never a throw', async () => {
  await initWasm();
  const log = new LogEngine();
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 10, y: 20 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  log.append(2000, 'human', 'mark_open', 'expr/clock', {});
  log.append(2010, 'human', 'set', 'expr/clock', { value: 9 });
  log.append(2020, 'human', 'mark_close', 'expr/clock', {});
  const doc = log.events();
  log.free();

  const engine = new LogEngine();
  replayLog(doc, engine);
  const hist = new HistoryEngine();
  const refusal = rebuildDag(engine, hist);

  assert.deepEqual(refusal, { rule: 'missing_kind', path: 'expr/clock' }, 'the refusal is named, not thrown');
  assert.deepEqual(hist.state(), { 'box/1': { x: 10, y: 20 } }, 'the valid prefix before the refusal still enters the DAG');
  assert.equal(engine.events(), doc, 'the log is byte-neutral under a refused replay');
  hist.free();
  engine.free();
});

test('persistence: pickPersistIo degrades to memory where neither Tauri nor web storage exists', async () => {
  await initWasm();
  const io = await pickPersistIo();
  assert.equal(await io.read(), '', 'no localStorage in node — the honest last resort');
});

test('persistence: a corrupt complete line refuses by name at the load boundary; a torn tail loads the prefix', async () => {
  await initWasm();
  const good = new LogEngine();
  good.append(1000, 'human', 'set', 'box/1', { x: 1 });
  const goodBytes = good.events();
  good.free();

  const corruptLine = JSON.stringify({ seq: 0, t: 10, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { y: null } } });
  const corrupt = memoryPersistIo(`${goodBytes}${corruptLine}\n`);
  await assert.rejects(
    loadDocument(corrupt),
    (err: unknown) =>
      err instanceof RefusalError &&
      err.refusal.rule === 'corrupt_log_line' &&
      err.refusal.path.includes('byte'),
    'a corrupt complete line refuses by the stable name WITH the byte offset the strict parse computed (FORMAT §1)',
  );

  const torn = memoryPersistIo(`${goodBytes}${corruptLine.slice(0, 20)}`);
  const doc = await loadDocument(torn);
  assert.equal(doc, goodBytes, 'a torn tail is a crash artifact: skipped, the readable prefix loads byte-identically');
});

test('persistence: refusalFromThrown — a raw throw is never promoted to the rule (FORMAT §1 load law)', async () => {
  await initWasm();
  const fallback = { rule: 'corrupt_log_line', path: '' } as const;

  const structured = refusalFromThrown('{"rule":"corrupt_log_line","path":"line at byte 83: Expected"}', fallback);
  assert.deepEqual(structured, { rule: 'corrupt_log_line', path: 'line at byte 83: Expected' }, 'a structured throw yields rule + byte detail');

  const prose = refusalFromThrown('line at byte 0: Expected', fallback);
  assert.deepEqual(prose, fallback, 'a raw prose throw keeps the stable name — never the drifting text');

  const wrapped = refusalFromThrown(new RefusalError({ rule: 'corrupt_log_line', path: 'line at byte 7' }), fallback);
  assert.deepEqual(wrapped, { rule: 'corrupt_log_line', path: 'line at byte 7' }, 'a RefusalError carries its own refusal');

  const error = refusalFromThrown(new Error('wasm.canonicalize_log is not a function'), fallback);
  assert.deepEqual(error, fallback, 'a binding Error never leaks its message into the rule');
});
