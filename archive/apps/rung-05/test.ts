//! apps/rung-05/test.ts — the rung's red-first repro (openspec/changes/rung-05,
//! task 1.1). The round-trip contract, written before the rung code lands:
//! a boot with no provider contact renders (offline default); a refresh
//! journals adopted rows as one typed gesture, gated before append, and the
//! validated snapshot survives through the seam; a failed refresh refuses by
//! name with zero bytes and the last good rows still render; a reload replays
//! byte-identically and boots clean (T23); the loading/refused states are
//! reads of the runtime status, never UI shadow state.
//!
//! RED NOW: ./document.ts and ./runtime.ts do not implement the spec yet
//! (the parallel draft held the rows behind the seam with only a count in
//! the log — superseded; the spec's law is rows as ordinary document data,
//! journaled as one typed gesture). This file fails until 2.1 lands the
//! runtime — the failing repro precedes the fix, per the law. The seam
//! (ts/resource.ts) and the document grammar (binding.ts) are closed and
//! unchanged: the seam is the typed boundary the snapshot crosses, the log
//! holds numbers, strings live in node paths (the row's name is its path).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  initWasm,
  foldEvents,
  canonicalizeLog,
  coalesceEvents,
  LogEngine,
  type Refusal,
} from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { localResourceAdapter, type ResourceAdapter, type ResourceSnapshot } from '../../ts/resource.ts';
import { memoryPersistIo, replayLog, type PersistIo } from '../../ts/persist.ts';
import { ROOT, LIST_PATH, LIST_SCHEMA, RESOURCE_ID, buildListLog } from './document.ts';
import { Rung05Runtime } from './runtime.ts';

/** A Map-backed Storage duck — the seam's storage contract, node side. */
function storage(seed: Readonly<Record<string, string>> = {}): Pick<Storage, 'getItem' | 'setItem'> {
  const values = new Map<string, string>(Object.entries(seed));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

function seam(store: Pick<Storage, 'getItem' | 'setItem'>): ResourceAdapter {
  return localResourceAdapter(store, RESOURCE_ID, LIST_SCHEMA);
}

/** A deterministic monotonic clock — the gate never shares a millisecond. */
function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

/** The fixture the provider answers with: schema-valid, two rows. */
const FIXTURE: ResourceSnapshot = {
  schemaVersion: 1,
  rows: [
    { name: 'apple', count: 5 },
    { name: 'pear', count: 3 },
  ],
};

test('rung-05: the list document folds grammar-valid and carries the pinned schema', async () => {
  await initWasm();
  const log = buildListLog();
  const state = foldEvents(log);

  assert.equal(validateState(state), null, 'the list document folds grammar-valid');
  assert.deepEqual(state[ROOT], { tag: 0 }, 'the root node');
  assert.equal(state[LIST_PATH]!['tag'], 3, 'the list node');
  assert.equal(state[LIST_PATH]!['schemaVersion'], 1, 'the list node carries the pinned schema version');
  assert.equal(state[LIST_PATH]!['rows'], undefined, 'no row count is stored — rows are nodes, the count is a read');
  assert.equal(LIST_SCHEMA.version, 1, 'the pinned schema version');
  assert.deepEqual(LIST_SCHEMA.fields, { name: 'string', count: 'number' }, 'the pinned typed fields');
  for (const p of Object.keys(state)) {
    assert.ok(!p.startsWith('motion:') && p !== 'expr/clock', `${p} — the document carries no motion/clock construct`);
  }
});

test('rung-05: a boot with no provider contact renders the list (offline default)', async () => {
  await initWasm();
  const io = memoryPersistIo();
  let providerCalled = 0;
  const provider = async (): Promise<ResourceSnapshot> => {
    providerCalled += 1;
    throw new Error('the boot must not call the provider');
  };

  const { runtime, refusal } = await Rung05Runtime.boot(io, seam(storage()), provider, ticker());
  assert.equal(refusal, null, 'a blank store boots clean');
  assert.equal(providerCalled, 0, 'offline default: zero provider contact at boot');
  assert.deepEqual(runtime.rows(), [], 'a blank store renders an empty list');
  assert.equal(runtime.status(), 'idle', 'the status read starts idle');
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'readback == fold at genesis');
  runtime.free();
});

test('rung-05: a successful refresh journals adopted rows as one typed gesture, fold == readback, snapshot survives the seam', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const store = storage();
  const { runtime, refusal } = await Rung05Runtime.boot(io, seam(store), async () => FIXTURE, ticker());
  assert.equal(refusal, null);

  const opsBefore = coalesceEvents(runtime.events()).length;
  assert.equal(await runtime.refresh(), null, 'a valid refresh journals');
  assert.equal(runtime.status(), 'ready', 'the status read is ready after adoption');
  assert.deepEqual(runtime.rows(), [
    { name: 'apple', count: 5 },
    { name: 'pear', count: 3 },
  ], 'the adopted rows are a read of the document');
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'readback == fold after refresh');
  const opsAfter = coalesceEvents(runtime.events()).length;
  assert.equal(opsAfter, opsBefore + 1, 'the refresh is ONE typed gesture — one op');

  const state = runtime.read();
  assert.deepEqual(state['rung05/list/apple'], { tag: 1, count: 5 }, 'a row is an ordinary node under the list');
  assert.deepEqual(state['rung05/list/pear'], { tag: 1, count: 3 }, 'the second row is an ordinary node');
  assert.ok(state['expr/list/apple']!['kind'] === 1, 'the row carries a display ref for the emitted readback');
  assert.equal(runtime.status(), 'ready', 'status is a runtime read, not document data');

  const persisted = JSON.parse(store.getItem('valoric:resource:rung05:rows') ?? 'null') as ResourceSnapshot;
  assert.deepEqual(persisted, FIXTURE, 'the validated snapshot survives through the seam');

  assert.equal(await runtime.undo(), true, 'one refresh is one undoable op');
  assert.deepEqual(runtime.rows(), [], 'undo restores the pre-refresh list');
  assert.equal(runtime.status(), 'idle', 'an undone refresh returns the status to idle');
  let drained = 0;
  // Undo history drains in order — the base document's own gestures are
  // undoable history too.
  // eslint-disable-next-line no-await-in-loop
  while (await runtime.undo()) drained++;
  assert.ok(drained >= 2, 'the base document gestures remain undoable history');
  runtime.free();
});

test('rung-05: a failed refresh refuses by name, zero bytes, the last good rows still render', async () => {
  await initWasm();
  const io = memoryPersistIo();
  let online = true;
  const { runtime } = await Rung05Runtime.boot(io, seam(storage()), async () => {
    if (!online) throw new Error('provider unreachable');
    return FIXTURE;
  }, ticker());
  await runtime.refresh();
  assert.equal(runtime.status(), 'ready');

  const bytes = runtime.events();
  online = false;
  const refusal = await runtime.refresh();
  assert.deepEqual(refusal, { rule: 'rung05_fetch_failed', path: LIST_PATH } as Refusal, 'the refusal is named');
  assert.equal(runtime.events(), bytes, 'a refused refresh changes no byte of the log');
  assert.deepEqual(runtime.rows(), [
    { name: 'apple', count: 5 },
    { name: 'pear', count: 3 },
  ], 'the last good rows still render');
  assert.equal(runtime.status(), 'refused:rung05_fetch_failed', 'the refusal is readable from the status read');
  runtime.free();
});

test('rung-05: bad version, bad field type and corrupt seam JSON refuse by the seam names, zero bytes', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const store = storage();
  let payload: ResourceSnapshot = FIXTURE;

  const { runtime } = await Rung05Runtime.boot(io, seam(store), async () => payload, ticker());
  await runtime.refresh();
  const bytes = runtime.events();

  payload = { schemaVersion: 2, rows: [] };
  const badVersion = await runtime.refresh();
  assert.deepEqual(badVersion, { rule: 'resource_snapshot_version_or_shape', path: LIST_PATH } as Refusal, 'a version mismatch refuses by the seam name');
  assert.equal(runtime.events(), bytes, 'zero bytes on version mismatch');
  assert.equal(runtime.status(), 'refused:resource_snapshot_version_or_shape', 'the seam refusal is readable from status');

  payload = { schemaVersion: 1, rows: [{ name: 'x', count: 'many' }] };
  const badType = await runtime.refresh();
  assert.deepEqual(badType, { rule: 'resource_field_type:count', path: LIST_PATH } as Refusal, 'a wrong field type refuses by the seam name');
  assert.equal(runtime.events(), bytes, 'zero bytes on field type mismatch');
  assert.equal(runtime.status(), 'refused:resource_field_type:count', 'the field refusal is readable from status');
  runtime.free();

  const corruptStore = storage({ 'valoric:resource:rung05:rows': '{not json' });
  const { runtime: corrupt, refusal: corruptRefusal } = await Rung05Runtime.boot(memoryPersistIo(), seam(corruptStore), async () => FIXTURE, ticker());
  assert.deepEqual(corruptRefusal, { rule: 'resource_snapshot_json', path: LIST_PATH } as Refusal, 'a corrupt persisted snapshot refuses by name at boot');
  assert.equal(corrupt.status(), 'refused:resource_snapshot_json', 'the seam refusal is readable from status');
  assert.deepEqual(corrupt.rows(), [], 'the document still boots from the log (T23 — a refused read never kills the boot)');
  corrupt.free();
});

test('rung-05: a motion/clock construct refuses by name (rung05_static)', async () => {
  await initWasm();
  const base = buildListLog();
  const engine = new LogEngine();
  replayLog(base, engine);
  // A grammar-valid motion over an existing row field: the grammar must not
  // refuse it, so the rung's own named check is what fires.
  const gesture = (path: string, fields: Readonly<Record<string, number>>, t: number): void => {
    engine.append(t, 'human', 'mark_open', path, {});
    engine.append(t, 'human', 'set', path, fields);
    engine.append(t, 'human', 'mark_close', path, {});
  };
  gesture('rung05/list/apple', { tag: 1, count: 5 }, 9000);
  gesture('motion:rung05/list/apple.count', { active: 1, start: 0, end: 100, duration: 500, at: 0, curve: 0 }, 9001);
  const corrupt = engine.events();
  engine.free();
  const seeding: PersistIo = {
    read: async () => corrupt,
    write: async () => {},
  };

  const { runtime, refusal } = await Rung05Runtime.boot(seeding, seam(storage()), async () => FIXTURE, ticker());
  assert.deepEqual(refusal, { rule: 'rung05_static', path: 'motion:rung05/list/apple.count' } as Refusal, 'the motion construct refuses by name');
  assert.equal(canonicalizeLog(runtime.events()), canonicalizeLog(corrupt), 'a refused doc changes no byte of the log');
  assert.equal(runtime.status(), 'refused:rung05_static', 'the refusal is readable from the status read');
  assert.deepEqual(runtime.rows(), [{ name: 'apple', count: 5 }], 'the list still renders what the log holds');
  runtime.free();
});

test('rung-05: a reload replays byte-identically and boots clean', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const { runtime } = await Rung05Runtime.boot(io, seam(storage()), async () => FIXTURE, ticker());
  await runtime.refresh();
  const bytes = canonicalizeLog(runtime.events());
  const rowsBefore = runtime.rows();
  assert.equal(runtime.status(), 'ready');
  runtime.free();

  const { runtime: again, refusal: refusal2 } = await Rung05Runtime.boot(io, seam(storage()), async () => FIXTURE, ticker());
  assert.equal(refusal2, null, 'the reloaded log boots clean');
  assert.equal(canonicalizeLog(again.events()), bytes, 'the reloaded log replays byte-identically');
  assert.deepEqual(again.rows(), rowsBefore, 'the reloaded list reads the same rows');
  assert.equal(again.status(), 'idle', 'a fresh boot is idle — ready is earned by a refresh act');
  assert.deepEqual(again.read(), foldEvents(bytes), 'the reloaded fold matches the stored bytes');
  again.free();
});

test('rung-05: emit is deterministic and the emitted list carries the folded rows through the runtime store', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const { runtime } = await Rung05Runtime.boot(io, seam(storage()), async () => FIXTURE, ticker());
  await runtime.refresh();
  const state = runtime.read();

  const first = emitReactFiles(state, ROOT);
  const second = emitReactFiles(state, ROOT);
  assert.deepEqual(first, second, 'identical state -> identical bytes');

  const replayed = foldEvents(
    canonicalizeLog(
      Object.entries(state)
        .map(([path, fields], seq) =>
          JSON.stringify({ seq, t: 1000 + seq, w: 'import', kind: 'set', payload: { path, fields } }),
        )
        .join('\n') + '\n',
    ),
  );
  assert.deepEqual(emitReactFiles(replayed, ROOT), first, 'a replay emits the same bytes');

  const list = first.find((f) => f.path === `${LIST_PATH}.jsx`);
  assert.ok(list, 'the list node emits a file');
  assert.ok(list!.body.includes('Rung05ListApple'), 'the emitted list imports its row components');
  const row = first.find((f) => f.path === 'rung05/list/apple.jsx');
  assert.ok(row, 'a row is an ordinary node, so it emits a component');
  assert.ok(row!.body.includes('data-path="rung05/list/apple"'), 'the row carries its document identity');
  assert.ok(row!.body.includes(`{readExpr('expr/list/apple')}`), 'the row value reads the runtime readback');
  assert.ok(row!.body.includes("from '../../../runtime.js'"), 'the emitted row imports the rung runtime as its store (three levels deep)');
  assert.ok(!row!.body.includes('wireClick'), 'no wire verb in a rung-05 row');

  for (const p of Object.keys(state)) {
    assert.ok(!p.startsWith('expr/') || p.startsWith('expr/list/'), `no display shadow — ${p}`);
  }
  runtime.free();
});

test('rung-05: a corrupt complete LOG line at boot refuses corrupt_log_line by the stable name — boot never throws, zero bytes change (T23)', async () => {
  await initWasm();
  const canonical = canonicalizeLog(buildListLog());
  const corrupt = canonical + '\n{"seq":99,"t":99,"w":"human" BROKEN\n';
  const io = memoryPersistIo(corrupt);

  let result: Awaited<ReturnType<typeof Rung05Runtime.boot>> | null = null;
  let threw: unknown = null;
  try {
    result = await Rung05Runtime.boot(io, seam(storage()), async () => FIXTURE, ticker());
  } catch (err) {
    threw = err;
  }
  assert.equal(threw, null, 'boot must not throw on a corrupt complete line');
  assert.ok(result !== null);
  assert.equal(result.refusal.rule, 'corrupt_log_line', 'the parse class refuses by the FORMAT §1 name, never the RefusalError message');
  assert.match(result.refusal.path, /byte/, 'the refusal carries the byte offset the strict parse computed');
  assert.deepEqual(result.runtime.rows(), [], 'the runtime boots on an empty log — the corrupt document is never folded');
  assert.equal(await io.read(), corrupt, 'the corrupt bytes are never touched, never truncated, never overwritten');
  result.runtime.free();
});

test('rung-05: an io rejection at the persist seam is named persist_failed, never an unhandled throw; the next refresh retries (sweep-7 FINDING 1 class)', async () => {
  await initWasm();
  // The flaky store: writes 1 and 3 land, write 2 rejects — a disk-full
  // class failure on the persist seam. refresh() must not throw out of the
  // seam (the host calls `void refresh()` — an unhandled rejection is the
  // class sweep 7 closed on rung-07), the in-memory log stays authoritative,
  // the store keeps the last settled snapshot, and the next settle point
  // retries and clears.
  let writes = 0;
  let stored = '';
  const flaky: PersistIo = {
    read: async () => stored,
    write: async (contents) => {
      writes += 1;
      if (writes === 2) throw new Error('disk full');
      stored = contents;
    },
  };
  const { runtime } = await Rung05Runtime.boot(flaky, seam(storage()), async () => FIXTURE, ticker());
  assert.equal(runtime.persistRefusal(), null, 'the seed persist succeeded');

  let threw: unknown = null;
  try {
    await runtime.refresh();
  } catch (err) {
    threw = err;
  }
  assert.equal(threw, null, 'an io rejection never escapes refresh() as an unhandled throw');
  const refusal = runtime.persistRefusal();
  assert.ok(refusal !== null, 'the rejected persist is named');
  assert.equal(refusal!.rule, 'persist_failed', 'the refusal is named');
  assert.equal(refusal!.path, LIST_PATH, 'the refusal names the document');
  assert.deepEqual(runtime.rows(), [
    { name: 'apple', count: 5 },
    { name: 'pear', count: 3 },
  ], 'the in-memory log stays authoritative — the gesture is not lost');
  assert.equal(stored.includes('apple'), false, 'the store keeps the last settled snapshot — never a half-gesture');

  assert.equal(await runtime.refresh(), null, 'the next refresh journals');
  assert.equal(runtime.persistRefusal(), null, 'the next settle point retries and clears the refusal');
  assert.equal(stored.includes('apple'), true, 'the retried persist wrote the full log');
  runtime.free();
});
