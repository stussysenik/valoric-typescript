//! apps/rung-08/test.ts — the rung's app-local red-first repro
//! (openspec/changes/rung-08, task 2.2). The full round trip, written before
//! the rung code lands: a prompt from the corpus produces a whole-app typed
//! proposal; a refused proposal changes zero bytes and names the construct
//! (`rung08_prose_only` for prose, the closed grammar's name for a
//! grammar-invalid proposal); an accepted proposal journals ONE `w:"golem"`
//! gesture, folds grammar-valid, emits deterministically, and reopens
//! byte-identical; undo/redo survive the accept in the DAG. If the raw log +
//! FSM + seam discipline cannot hold this loop, the rung refuses it and
//! names `rung08_langgraph_required` (T29) — it never pre-installs.
//!
//! RED NOW: `./document.ts` (the rung code: corpus, propose leg, accept
//! leg) does not exist yet, so this file fails at import — the failing
//! repro precedes the fix, per the law.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  initWasm,
  foldEvents,
  canonicalizeLog,
  coalesceEvents,
  LogEngine,
  HistoryEngine,
} from '../../ts/canvas/binding.ts';
import { validateState, type State } from '../../ts/index.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { memoryPersistIo, replayLog, rebuildDag, saveDocument, loadDocument } from '../../ts/persist.ts';
import { CORPUS, RAMEN, COUNTER, PROSE_ONLY, proposeApp, acceptProposal } from './document.ts';
import { Rung08Runtime } from './runtime.ts';

/** The accepted counter document's root — the emitted tree's root path. */
const ROOT = 'count';

test('rung08: a corpus prompt produces a whole-app typed proposal', async () => {
  await initWasm();
  const outcome = await proposeApp(COUNTER);
  assert.equal(outcome.refusal, null, 'the counter prompt proposes without refusal');
  assert.ok(outcome.op !== null, 'a typed op came back');
  const op = outcome.op;
  assert.ok(Object.keys(op.fwd).length >= 5, 'the op covers the whole app (count + expr tree)');
  assert.ok(op.fwd['count'] !== undefined, 'the layout node is in the op');
  assert.ok(Object.keys(op.fwd['count']!).includes('x'), 'the count node carries its field');
  assert.ok(op.fwd['expr/clock'] !== undefined, 'the clock node is in the op (motion trigger)');
  assert.ok(op.fwd['expr/call/add'] !== undefined, 'the add call is in the op (wire verb)');
});

test('rung08: a prose-only prompt is refused by name with zero bytes', async () => {
  await initWasm();
  const engine = new LogEngine();
  const outcome = await proposeApp(PROSE_ONLY);
  assert.equal(outcome.accepted, false, 'a prose-only prompt is never accepted');
  assert.ok(outcome.refusal !== null, 'a refusal is named');
  assert.equal(outcome.refusal!.rule, 'rung08_prose_only', 'the prose-only refusal is named');
  assert.equal(engine.events(), '', 'a refused proposal appends zero bytes');
  engine.free();
});

test('rung08: a grammar-invalid proposal refuses by name, byte-neutral', async () => {
  await initWasm();
  const engine = new LogEngine();
  // The frozen tape's intentionally-invalid entry (the simple-calculator
  // prompt) carries an empty path — the loop must refuse it with the closed
  // grammar's name before any byte lands.
  const outcome = await proposeApp('a simple calculator with buttons for plus and minus and a clear button');
  assert.equal(outcome.accepted, false, 'the invalid proposal is not accepted');
  assert.ok(outcome.refusal !== null && outcome.refusal.rule !== '', 'the refusal is named');
  assert.equal(engine.events(), '', 'a refused proposal appends zero bytes');
  engine.free();
});

test('rung08: an accepted proposal journals ONE w:golem gesture and folds grammar-valid', async () => {
  await initWasm();
  const engine = new LogEngine();
  const outcome = await proposeApp(COUNTER);
  assert.ok(outcome.accepted && outcome.op !== null, 'the counter prompt is accepted');
  const accepted = acceptProposal(engine, outcome.op, 10);
  assert.equal(accepted, null, 'accepting the validated op refuses nothing');

  const log = engine.events();
  const lines = log.trimEnd().split('\n');
  assert.ok(lines.length >= 2, 'the gesture journals events');
  for (const line of lines) {
    assert.equal(JSON.parse(line)['w'], 'golem', 'every event is a golem write');
  }
  const first = JSON.parse(lines[0]!);
  const last = JSON.parse(lines[lines.length - 1]!);
  assert.equal(first['kind'], 'mark_open', 'the gesture opens with mark_open');
  assert.equal(last['kind'], 'mark_close', 'the gesture closes with mark_close');
  assert.equal(coalesceEvents(log).length, 1, 'the whole proposal is ONE gesture (mvp law)');
  assert.equal(validateState(foldEvents(log)), null, 'the folded state passes the grammar gate');
  engine.free();
});

test('rung08: emit over the accepted state is deterministic and the emitted app runs', async () => {
  await initWasm();
  const engine = new LogEngine();
  const outcome = await proposeApp(COUNTER);
  assert.ok(outcome.accepted && outcome.op !== null);
  acceptProposal(engine, outcome.op, 10);
  const state: State = foldEvents(engine.events());

  const first = emitReactFiles(state, ROOT);
  const second = emitReactFiles(state, ROOT);
  assert.equal(first.length, second.length, 'identical state emits the same file set');
  assert.deepEqual(
    JSON.stringify(first) === JSON.stringify(second) ? 'same' : 'diff',
    'same',
    'identical state emits identical bytes',
  );
  assert.ok(first.length >= 1, 'the emit produces files');
  const root = first.find((file) => file.path === 'count.jsx');
  assert.ok(root !== undefined, 'the root node emits its file');
  assert.ok(root.body.includes('data-path="count"'), 'the emitted root carries its document identity');
  engine.free();
});

test('rung08: reload replays byte-identically and boots clean (T23); the store round-trips', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const engine = new LogEngine();
  const outcome = await proposeApp(COUNTER);
  assert.ok(outcome.accepted && outcome.op !== null);
  acceptProposal(engine, outcome.op, 10);
  const log = canonicalizeLog(engine.events());
  await saveDocument(io, log);

  const reloaded = await loadDocument(io);
  assert.equal(reloaded, log, 'the store returns the canonical bytes, byte-identically');

  const replay = new LogEngine();
  replayLog(reloaded, replay);
  const hist = new HistoryEngine();
  const refusal = rebuildDag(replay, hist);
  assert.equal(refusal, null, 'the replayed log boots clean');
  assert.deepEqual(foldEvents(replay.events()), foldEvents(log), 'the reopened fold equals the shipped state');
  assert.equal(validateState(foldEvents(replay.events())), null, 'the reopened state is grammar-valid');

  // undo/redo survive the accept — the DAG, not a stack.
  const undone = hist.undo();
  assert.ok(undone !== null, 'undo walks the accepted gesture');
  const redo = hist.redo();
  assert.ok(redo !== null, 'redo restores the accepted gesture');
  assert.deepEqual(hist.state(), foldEvents(log), 'redo lands on the accepted folded state');
  replay.free();
  hist.free();
  engine.free();
});

test('rung08: a corrupt complete log line at boot refuses by name — boot never throws, zero bytes change (T23)', async () => {
  await initWasm();
  const engine = new LogEngine();
  const outcome = await proposeApp(COUNTER);
  assert.ok(outcome.accepted && outcome.op !== null);
  acceptProposal(engine, outcome.op, 30);
  const canonical = canonicalizeLog(engine.events());
  const corrupt = canonical + '\n{"seq":99,"t":99,"w":"human" BROKEN\n';
  const io = memoryPersistIo(corrupt);

  let result: Awaited<ReturnType<typeof Rung08Runtime.boot>> | null = null;
  let threw: unknown = null;
  try {
    result = await Rung08Runtime.boot(io);
  } catch (err) {
    threw = err;
  }
  assert.equal(threw, null, 'boot must not throw on a corrupt complete line');
  assert.ok(result !== null);
  assert.equal(result.refusal.rule, 'corrupt_log_line', 'the parse class refuses by the FORMAT §1 name');
  assert.match(result.refusal.path, /byte/, 'the refusal carries the byte offset the strict parse computed');
  assert.deepEqual(result.runtime.read(), {}, 'the runtime boots on an empty log — the corrupt document is never folded');
  assert.equal(await io.read(), corrupt, 'the corrupt bytes are never touched, never truncated, never overwritten');
  result.runtime.free();
  engine.free();
});

test('rung08: the ramen-shop corpus prompt accepts as a layout app; prose never lands', async () => {
  await initWasm();
  const shop = await proposeApp(RAMEN);
  assert.equal(shop.refusal, null, 'the shop prompt proposes without refusal');
  assert.ok(shop.op !== null);
  const engine = new LogEngine();
  acceptProposal(engine, shop.op, 20);
  const state = foldEvents(engine.events());
  assert.ok(state['shop'] !== undefined, 'the shop node exists');
  assert.ok(state['dish/1'] !== undefined, 'the first dish exists');
  assert.equal(validateState(state), null, 'the shop document folds grammar-valid');
  assert.ok(CORPUS.includes(COUNTER), 'the corpus ships the counter prompt');
  assert.ok(CORPUS.includes(RAMEN), 'the corpus ships the shop prompt');
  engine.free();
});

test('rung08: an io rejection at the persist seam is named persist_failed, never an unhandled throw; the next act retries (sweep-7 FINDING 1 class)', async () => {
  // The flaky store: writes 1 and 3 land, write 2 rejects — a disk-full
  // class failure on the persist seam. undo() must not throw out of the
  // seam (the host calls `void undo()` — an unhandled rejection is the
  // class sweep 7 closed), the in-memory log stays authoritative, the
  // store keeps the last settled snapshot, and the next act retries.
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
  const engine = new LogEngine();
  const outcome = await proposeApp(COUNTER);
  assert.ok(outcome.accepted && outcome.op !== null);
  acceptProposal(engine, outcome.op, 10);
  await saveDocument(flaky, canonicalizeLog(engine.events()));
  engine.free();
  const { runtime } = await Rung08Runtime.boot(flaky);
  const bytesBefore = runtime.events();
  assert.equal(runtime.persistRefusal(), null, 'the seed persist succeeded');

  await runtime.undo();
  assert.equal(runtime.persistRefusal()!.rule, 'persist_failed', 'the rejected persist is named');
  assert.notEqual(runtime.events(), bytesBefore, 'the in-memory log stays authoritative — the undo gesture is not lost');
  assert.ok(!stored.includes('"w":"human"'), 'the store keeps the last settled snapshot — never a half-gesture');

  assert.equal(await runtime.redo(), true, 'the redo act lands');
  assert.equal(runtime.persistRefusal(), null, 'the next act retries and clears the refusal');
  assert.ok(stored.length > 0, 'the retried persist wrote the store');
  runtime.free();
});
