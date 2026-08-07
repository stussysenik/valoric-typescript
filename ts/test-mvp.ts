//! The mvp change (openspec/changes/mvp): projects, the generative side
//! panel's accept/reject law, and reopen byte-identity. The panel's DOM is
//! browser-verified; the logic under it lives here.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, type Op, LogEngine, HistoryEngine, coalesceEvents, validateOpAgainstState } from './canvas/binding.ts';
import { journalOp } from './journal.ts';
import { projectStore } from './projects.ts';
import { localStoragePersistIo, saveDocument, loadDocument, replayLog, rebuildDag } from './persist.ts';
import { propose } from './golem/index.ts';

function fakeStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { readonly backing: Record<string, string> } {
  const backing: Record<string, string> = {};
  return {
    backing,
    getItem: (k) => backing[k] ?? null,
    setItem: (k, v) => {
      backing[k] = v;
    },
    removeItem: (k) => {
      delete backing[k];
    },
  };
}

/** The shell's accept path, extracted: a proposal becomes one gesture on the
 * log through `journalOp` (mark-open, per-path set/remove events, mark-close —
 * coalescing groups it into one op, so a reloaded DAG validates the whole
 * proposal at once) with `w: "golem"`, then a committed op on the DAG. */
function accept(op: Op, log: LogEngine, hist: HistoryEngine): void {
  journalOp(log, 'golem', op);
  hist.commit('golem', op);
}

test("mvp: projects — each project’s log lives under its own key, and the list is a separate record", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);

  assert.equal(store.list().length, 0, 'a fresh store has no projects');
  const a = store.create('Shop');
  const b = store.create('Menu');
  assert.equal(store.list().length, 2);
  assert.notEqual(a.id, b.id);

  // Two documents, two keys — nothing shared but the list record.
  const ioA = localStoragePersistIo(storage, store.docKey(a.id));
  const ioB = localStoragePersistIo(storage, store.docKey(b.id));

  const log = new LogEngine();
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 10, y: 20 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  await saveDocument(ioA, log.events());

  assert.equal(await loadDocument(ioB), '', "the other project's document is untouched");
  assert.equal(storage.backing[store.docKey(a.id)], log.events(), 'the bytes sit under the project key');
  log.free();
});

test("mvp: projects — rename, remove, last-open; a removed project takes its document with it", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);

  const a = store.create('A');
  store.remember(a.id);
  store.rename(a.id, 'Renamed');
  assert.equal(store.list()[0]?.name, 'Renamed');
  assert.equal(store.lastOpen(), a.id);

  const io = localStoragePersistIo(storage, store.docKey(a.id));
  const log = new LogEngine();
  log.append(1000, 'human', 'set', 'box/1', { x: 1 });
  await saveDocument(io, log.events());

  store.remove(a.id);
  assert.equal(store.list().length, 0, 'the list entry is gone');
  assert.equal(store.lastOpen(), null, 'the last-open pointer is cleared');
  assert.equal(storage.backing[store.docKey(a.id)], undefined, 'the document key is orphaned by removal');
  log.free();
});

test("mvp: projects — reopen is byte-identical, and the rebuilt DAG renders and undoes", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);
  const project = store.create('Persist');

  const io = localStoragePersistIo(storage, store.docKey(project.id));
  const log = new LogEngine();
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 10, y: 20 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  const doc = log.events();
  await saveDocument(io, doc);

  // Reopen — the shell's mount path: fresh engines, replay, rebuild the DAG.
  const engine = new LogEngine();
  replayLog(doc, engine);
  assert.equal(engine.events(), doc, 'reopen replays to the identical bytes');
  const hist = new HistoryEngine();
  rebuildDag(engine, hist);
  assert.equal(hist.state()['box/1']?.['x'], 10, 'the reopened document renders');
  assert.ok(hist.undo(), 'undo works across the reopen boundary');
  engine.free();
  hist.free();
  log.free();
});

test("mvp: aspect — a valid proposal accepts through the log, and undo crosses the model boundary", async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();

  const before = hist.state();
  const op = await propose('a counter with one button that adds one', before);
  assert.equal(validateOpAgainstState(before, op), null, 'the grammar gate admits the proposal');

  accept(op, log, hist);
  const after = hist.state();
  assert.notDeepEqual(after, before, 'the accepted proposal changed the document');
  assert.ok(after['count'], 'the counter exists in the folded document');
  assert.ok(log.events().includes('"golem"'), 'the log records the writer as golem');

  // Undo restores the pre-proposal state — the model boundary is not special.
  const undone = hist.undo();
  assert.ok(undone);
  assert.deepEqual(hist.state(), before, 'undo restores the document across the model boundary');

  hist.free();
  log.free();
});

test("mvp: aspect — a removal-bearing proposal is accepted and not resurrected by a reload", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);
  const project = store.create('Replace');
  const io = localStoragePersistIo(storage, store.docKey(project.id));

  const log = new LogEngine();
  const hist = new HistoryEngine();
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 1, y: 2 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  for (const op of coalesceEvents(log.events())) {
    hist.commit(op.name, op);
  }

  // The tape proposes the counter as the whole new document — removing the box.
  const op = await propose('a counter with one button that adds one', hist.state());
  const removal = firstRemovedPath(op);
  assert.ok(removal !== null, 'the proposal removes a path');
  assert.equal(removal, 'box/1');

  accept(op, log, hist);
  assert.ok(log.events().includes('"remove"'), 'the removal is journaled, not skipped');
  const live = hist.state();
  assert.equal(live['box/1'], undefined, 'the accepted proposal replaced the document');

  const doc = log.events();
  await saveDocument(io, doc);

  // Reopen — the shell's mount path: fresh engines, replay, rebuild the DAG.
  const engine = new LogEngine();
  replayLog(doc, engine);
  assert.equal(engine.events(), doc, 'reopen replays to the identical bytes');
  const hist2 = new HistoryEngine();
  rebuildDag(engine, hist2);
  assert.deepEqual(hist2.state(), live, 'the reload does not resurrect the removed box');
  engine.free();
  hist2.free();
  hist.free();
  log.free();
});

test("mvp: reload — an accepted proposal's log rebuilds into the same DAG state", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);
  const project = store.create('Counter');

  const io = localStoragePersistIo(storage, store.docKey(project.id));
  const log = new LogEngine();
  const hist = new HistoryEngine();

  const op = await propose('a counter with one button that adds one', hist.state());
  assert.equal(firstRemovedPath(op), null, 'on an empty document the proposal is removal-free');
  accept(op, log, hist);
  const live = hist.state();
  const doc = log.events();
  await saveDocument(io, doc);

  // Reopen — the shell's mount path: fresh engines, replay, rebuild the DAG.
  const engine = new LogEngine();
  replayLog(doc, engine);
  assert.equal(engine.events(), doc, 'reopen replays to the identical bytes');
  const hist2 = new HistoryEngine();
  rebuildDag(engine, hist2);
  assert.deepEqual(hist2.state(), live, 'the reloaded DAG equals the accepted state (children before parents)');
  engine.free();
  hist2.free();
  hist.free();
  log.free();
});

function firstRemovedPath(op: Op): string | null {
  for (const [path, fields] of Object.entries(op.fwd)) {
    for (const value of Object.values(fields)) {
      if (value === null) return path;
    }
  }
  return null;
}

test("mvp: aspect — a refused proposal is shown by name and is byte-neutral", async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  log.append(1000, 'human', 'set', 'box/1', { x: 1 });
  for (const op of coalesceEvents(log.events())) {
    hist.commit(op.name, op);
  }

  const before = log.events();
  const op = await propose('a simple calculator with buttons for plus and minus and a clear button', hist.state());
  const refusal = validateOpAgainstState(hist.state(), op);
  assert.ok(refusal !== null, 'the empty-path mock is refused by the grammar');
  assert.ok(refusal.rule.length > 0, 'the refusal names a rule');
  assert.ok(refusal.path.length >= 0);

  assert.equal(log.events(), before, 'a refusal changes no byte of the log');

  hist.free();
  log.free();
});
