//! ts/test-rung-02.ts — the rung-02 gate (openspec/changes/rung-02, spec: roundtrip).
//!
//! The falsifiable claim: a click in the running emitted app is an event on the
//! document — journaled through the same typed surface, folded into the same
//! state, undone by the same undo, replayed by the same reload. The runtime
//! holds no shadow document: readback == fold(events) after every click.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  initWasm,
  foldEvents,
  canonicalizeLog,
  evalAt,
  LogEngine,
  type Refusal,
} from './canvas/binding.ts';
import { validateState } from './index.ts';
import { emitReactFiles } from './adapters/react/emit.ts';
import { renderWires, parseWire } from './wiring/index.ts';
import { memoryPersistIo, replayLog, type PersistIo } from './persist.ts';
import { DOC, buildCounterLog } from '../apps/rung-02/document.ts';
import { Rung02Runtime, mount, readExpr, wireClick, undo } from '../apps/rung-02/runtime.ts';

/** A deterministic monotonic clock — the gate never shares a millisecond. */
function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

test('rung-02: the counter-card document folds grammar-valid, wire reads button->count', async () => {
  await initWasm();
  const log = buildCounterLog();
  const state = foldEvents(log);

  assert.equal(validateState(state), null, 'the counter-card document folds grammar-valid');

  const wires = renderWires(state);
  assert.equal(wires.length, 1);
  assert.equal(wires[0]!.path, DOC.wire);
  assert.equal(wires[0]!.from, DOC.buttonHit);
  assert.equal(wires[0]!.to, DOC.countField);
  assert.equal(wires[0]!.active, 1);
  const parsed = parseWire(DOC.wire, state[DOC.wire]!);
  assert.deepEqual(parsed, { path: DOC.wire, from: DOC.buttonHit, to: DOC.countField, active: 1 }, 'the wire parses at the typed boundary');

  assert.deepEqual(state[DOC.button], { tag: 2, x: 16, y: 16, w: 160, h: 48, hit: 0 }, 'the button node');
  assert.deepEqual(state[DOC.count], { tag: 1, x: 16, y: 80, w: 160, h: 48, count: 0 }, 'the state node carrying count');
  assert.equal(state[DOC.display]!['kind'], 1, 'the display is an expression ref over count');
  assert.equal(state[DOC.click]!['kind'], 2, 'the click is a pinned arithmetic call');

  assert.equal(evalAt(state, DOC.display, 0), 0, 'the display reads count at zero');
  assert.equal(evalAt(state, DOC.click, 0), 1, 'the click expr is count + 1 through pinned arithmetic');
});

test('rung-02: emit is deterministic, wired button carries the runtime click binding, display reads the runtime', async () => {
  await initWasm();
  const state = foldEvents(buildCounterLog());

  const first = emitReactFiles(state, DOC.root);
  const second = emitReactFiles(state, DOC.root);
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
  assert.deepEqual(emitReactFiles(replayed, DOC.root), first, 'a replay emits the same bytes');

  const button = first.find((f) => f.path === `${DOC.button}.jsx`);
  assert.ok(button, 'the button emits a file');
  assert.ok(button!.body.includes(`onClick={() => wireClick('${DOC.button}')}`), 'the wired button carries the click binding');
  assert.ok(button!.body.includes("from '../../runtime.js'"), 'the emitted file names its runtime import deterministically');

  const count = first.find((f) => f.path === `${DOC.count}.jsx`);
  assert.ok(count, 'the count node emits a file');
  assert.ok(count!.body.includes(`{readExpr('${DOC.display}')}`), 'the display reads the runtime readback');
  assert.ok(count!.body.includes('data-wire="rung02/1.hit->rung02/2.count"'), 'the wire rides the emitted target node');
});

test('rung-02: clicks journal one typed event, readback == fold after every click, undo replays to start', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const { runtime, refusal } = await Rung02Runtime.boot(io, ticker());
  assert.equal(refusal, null, 'a blank log boots to the counter-card document');

  assert.equal(runtime.display(), 0, 'the counter starts at zero');
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'readback == fold at genesis');

  assert.equal(await runtime.click(DOC.button), null, 'a click on the wired button journals');
  assert.equal(runtime.display(), 1);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'readback == fold after the first click');
  assert.deepEqual(runtime.read()[DOC.button]!['hit'], 1, 'the journaled event is the button actuation the wire drives');

  assert.equal(await runtime.click(DOC.button), null);
  assert.equal(runtime.display(), 2);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'readback == fold after the second click');

  const lastLine = runtime.events().trimEnd().split('\n').at(-1)!;
  assert.equal(JSON.parse(lastLine)['w'], 'human', 'clicks are journaled as human writes');

  assert.equal(await runtime.undo(), true, 'one undo restores the pre-click state');
  assert.equal(runtime.display(), 1);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'readback == fold after undo');
  const undoLine = runtime.events().trimEnd().split('\n').at(-1)!;
  assert.equal(JSON.parse(undoLine)['w'], 'human', 'the undo is itself a journaled human write');

  assert.equal(await runtime.undo(), true);
  assert.equal(runtime.display(), 0, 'two undos return to the counter at zero');
  assert.equal(await runtime.undo(), true, 'the wire gesture is still undoable history');
  assert.equal(runtime.display(), 0, 'the count still reads zero with the wire undone');
  assert.equal(await runtime.undo(), true, 'the click-expression gesture is still undoable history');
  let drained = 0;
  // Undo history drains in order — Promise.all would corrupt the DAG.
  // eslint-disable-next-line no-await-in-loop
  while (await runtime.undo()) drained++;
  assert.ok(drained >= 4, 'undo drains the whole document history, not only the clicks');
  runtime.free();
});

test('rung-02: reload replays byte-identically and boots clean', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const { runtime, refusal } = await Rung02Runtime.boot(io, ticker());
  assert.equal(refusal, null);

  await runtime.click(DOC.button);
  await runtime.click(DOC.button);
  await runtime.undo();
  const bytes = canonicalizeLog(runtime.events());
  const displayBefore = runtime.display();
  assert.equal(displayBefore, 1, 'two clicks then one undo read one');
  runtime.free();

  const { runtime: again, refusal: refusal2 } = await Rung02Runtime.boot(io, ticker());
  assert.equal(refusal2, null);
  assert.equal(canonicalizeLog(again.events()), bytes, 'the reloaded log replays byte-identically');
  assert.equal(again.display(), displayBefore, 'the reloaded runtime reads the same count');
  assert.deepEqual(again.read(), foldEvents(bytes), 'the reloaded fold matches the stored bytes');

  await again.click(DOC.button);
  assert.equal(again.display(), displayBefore + 1, 'the reloaded runtime journals and folds on top');
  again.free();
});

test('rung-02: a click on a node with no active wire refuses by name, zero bytes', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const { runtime } = await Rung02Runtime.boot(io, ticker());

  const before = runtime.events();
  const refusal = await runtime.click(DOC.count);
  assert.deepEqual(refusal, { rule: 'rung02_unwired_click', path: DOC.count } as Refusal, 'the refusal is named');
  assert.equal(runtime.events(), before, 'a refused click changes no byte of the log');
  assert.equal(runtime.display(), 0, 'a refused click changes no value');
  runtime.free();
});

test('rung-02: a refused replay never kills the boot (T23)', async () => {
  await initWasm();
  const doc = buildCounterLog();
  const engine = new LogEngine();
  replayLog(doc, engine);
  engine.append(9999, 'human', 'mark_open', 'wire:rung02/2.count->rung02/2.count', {});
  engine.append(9999, 'human', 'set', 'wire:rung02/2.count->rung02/2.count', { active: 1 });
  engine.append(9999, 'human', 'mark_close', 'wire:rung02/2.count->rung02/2.count', {});
  const corrupt = engine.events();
  engine.free();
  const seeding: PersistIo = {
    read: async () => corrupt,
    write: async () => {},
  };

  const { runtime, refusal } = await Rung02Runtime.boot(seeding, ticker());
  assert.deepEqual(refusal, { rule: 'self_wire', path: 'wire:rung02/2.count->rung02/2.count' } as Refusal, 'the refusal is named, not thrown');
  assert.equal(runtime.display(), null, 'the corrupted wire refuses evaluation — the readback is total, never a throw');
  assert.equal(canonicalizeLog(runtime.events()), canonicalizeLog(corrupt), 'the refused replay changes no byte of the log');
  assert.equal(runtime.read()['wire:rung02/2.count->rung02/2.count']!['active'], 1, 'the fold still holds the valid prefix and the refused node');
  runtime.free();
});

test('rung-02: the emitted binding functions drive the mounted runtime', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const { runtime } = await Rung02Runtime.boot(io, ticker());
  mount(runtime);

  assert.equal(readExpr(DOC.display), 0, 'the display readback starts at zero');
  await wireClick(DOC.button);
  assert.equal(readExpr(DOC.display), 1, 'a wired click through the emitted binding journals one event');
  await undo();
  assert.equal(readExpr(DOC.display), 0, 'undo through the emitted binding restores the pre-click value');
  runtime.free();
});

test('rung-02: a corrupt complete log line at boot refuses by name — boot never throws, zero bytes change (T23)', async () => {
  await initWasm();
  const canonical = canonicalizeLog(buildCounterLog());
  const corrupt = canonical + '\n{"seq":99,"t":99,"w":"human" BROKEN\n';
  const io = memoryPersistIo(corrupt);

  let result: Awaited<ReturnType<typeof Rung02Runtime.boot>> | null = null;
  let threw: unknown = null;
  try {
    result = await Rung02Runtime.boot(io, ticker());
  } catch (err) {
    threw = err;
  }
  assert.equal(threw, null, 'boot must not throw on a corrupt complete line');
  assert.ok(result !== null);
  assert.ok(result.refusal !== null, 'the boot refusal is named');
  assert.equal(result.refusal.rule, 'corrupt_log_line', 'the parse class refuses by the FORMAT §1 name');
  assert.match(result.refusal.path, /byte/, 'the refusal carries the byte offset the strict parse computed');
  assert.deepEqual(result.runtime.read(), {}, 'the runtime boots on an empty log — the corrupt document is never folded');
  assert.equal(await io.read(), corrupt, 'the corrupt bytes are never touched, never truncated, never overwritten');
  result.runtime.free();
});

test('rung-02: an io rejection at the persist seam is named persist_failed, never an unhandled throw; the next act retries (sweep-7 FINDING 1 class)', async () => {
  await initWasm();
  // The flaky store: writes 1 and 3 land, write 2 rejects — a disk-full
  // class failure on the persist seam. click()/undo() must not throw out of
  // the seam (the host calls `void undo()` — an unhandled rejection is the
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
  const { runtime } = await Rung02Runtime.boot(flaky, ticker());
  assert.equal(runtime.persistRefusal(), null, 'the seed persist succeeded');
  assert.equal(runtime.display(), 0, 'the counter starts at zero');

  assert.equal(await runtime.click(DOC.button), null, 'the first click journals in memory');
  assert.equal(runtime.persistRefusal()!.rule, 'persist_failed', 'the rejected persist is named');
  assert.equal(runtime.persistRefusal()!.path, DOC.button, 'the refusal names the acted node');
  assert.equal(runtime.display(), 1, 'the in-memory log stays authoritative — the click is not lost');
  assert.ok(!stored.includes('"hit":1'), 'the store keeps the last settled snapshot — never a half-gesture');

  assert.equal(await runtime.click(DOC.button), null, 'the next click journals');
  assert.equal(runtime.persistRefusal(), null, 'the next act retries and clears the refusal');
  assert.equal(stored.includes('"hit":1'), true, 'the retried persist wrote the full log');
  runtime.free();
});
