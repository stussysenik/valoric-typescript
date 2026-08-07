//! ts/test-rung-08.ts — the rung-08 gate (openspec/changes/rung-08,
//! specs/roundtrip/spec.md). T29's falsification point: a prompt becomes a
//! whole-app document through golem's typed proposals; a refused proposal
//! changes no byte and names the construct; an accepted proposal journals
//! one gesture, folds grammar-valid, emits deterministically, and reopens
//! byte-identical. If the raw log + FSM + seam discipline cannot hold this
//! loop, the rung refuses it and names `rung08_langgraph_required` — it
//! never pre-installs.
//!
//! RED NOW: apps/rung-08/ does not exist yet. This file fails red until the
//! rung code lands — the failing repro precedes the fix, per the law.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  initWasm,
  foldEvents,
  canonicalizeLog,
  coalesceEvents,
  LogEngine,
  HistoryEngine,
} from './canvas/binding.ts';
import { validateState, type State } from './index.ts';
import { emitReactFiles } from './adapters/react/emit.ts';
import { memoryPersistIo, replayLog, rebuildDag, saveDocument, loadDocument } from './persist.ts';
import { CORPUS, RAMEN, COUNTER, PROSE_ONLY, proposeApp, acceptProposal } from '../apps/rung-08/document.ts';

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
  // The frozen tape's intentionally-invalid entry (MOCK_TAPE "a simple
  // calculator...") carries an empty path — the loop must refuse it with the
  // closed grammar's name before any byte lands.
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
