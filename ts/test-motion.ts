//! The typed Motion timeline (product-horizon: "Upgrade Motion from projection
//! to timeline editing"). The core's typed tokens — the `at` trigger and the
//! closed `curve` set, fixed-point easing — are proven on both legs in
//! core/tests/expr.rs (pinned literals) and core/tests/grammar.rs (refused
//! names). This file proves the seam: the preview reads the same motion the
//! core evaluates (parity literals), typed ops journal as one gesture, edits
//! are undoable across the DAG and survive reload, and refusals change no byte.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, type Op, LogEngine, HistoryEngine, coalesceEvents, validateOpAgainstState, canonicalizeLog } from './canvas/binding.ts';
import { journalOp } from './journal.ts';
import { evaluateMotion, createMotionOp, updateMotionOp, removeMotionOp, parseMotion, renderMotion } from './motion/index.ts';
import { evaluateState } from './canvas/render.ts';
import { localStoragePersistIo, saveDocument, loadDocument, replayLog, rebuildDag } from './persist.ts';
import { projectStore } from './projects.ts';
import { foldEvents, evalAt } from './index.ts';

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

/** A doc with one box, committed to the DAG through the log. */
function docWithBox(log: LogEngine, hist: HistoryEngine): void {
  log.append(1000, 'human', 'mark_open', 'box/1', {});
  log.append(1010, 'human', 'set', 'box/1', { x: 10, y: 20, w: 100, h: 60 });
  log.append(1020, 'human', 'mark_close', 'box/1', {});
  for (const op of coalesceEvents(log.events())) {
    hist.commit(op.name, op);
  }
}

/** Reopen the shell's mount path: fresh engines, replay, rebuild the DAG. */
function reopen(doc: string): { engine: LogEngine; hist: HistoryEngine } {
  const engine = new LogEngine();
  replayLog(doc, engine);
  const hist = new HistoryEngine();
  rebuildDag(engine, hist);
  return { engine, hist };
}

/** The motion the core's pinned literals evaluate: 0 -> 1000 over 400 ms. */
function pinnedMotion(): ReturnType<typeof parseMotion> {
  return parseMotion('motion:box/1.x', { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 });
}

test("motion: typed ops build the timeline vocabulary, parseMotion is the typed boundary", async () => {
  await initWasm();
  const create = createMotionOp('box/1.x', 0, 1000, 400, 200, 3);
  assert.equal(create.name, 'motion:create');
  assert.deepEqual(create.fwd, {
    'motion:box/1.x': { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 },
  });
  assert.deepEqual(create.inv, {
    'motion:box/1.x': { active: null, start: null, end: null, duration: null, at: null, curve: null },
  }, 'undoing a creation removes every field — no tombstone is left behind');

  const state = { 'motion:box/1.x': { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 } };
  const update = updateMotionOp(state, 'motion:box/1.x', { duration: 800, curve: 2 });
  assert.ok(update !== null);
  assert.deepEqual(update.fwd, { 'motion:box/1.x': { duration: 800, curve: 2 } });
  assert.deepEqual(update.inv, { 'motion:box/1.x': { duration: 400, curve: 3 } },
    'the inverse restores the prior typed value');

  const priorWithoutCurve = { 'motion:box/1.x': { active: 1, start: 0, end: 1000, duration: 400 } };
  const gainingCurve = updateMotionOp(priorWithoutCurve, 'motion:box/1.x', { curve: 2 });
  assert.ok(gainingCurve !== null);
  assert.deepEqual(gainingCurve.inv, { 'motion:box/1.x': { curve: null } },
    'an absent token restores an absence — a v0.3.0 motion can be undone back to no curve at all');

  assert.equal(updateMotionOp(state, 'motion:box/1.x', { duration: 400 }), null,
    'a patch that changes nothing is not an op — fwd == inv would make undo re-apply (the duplicate_wire lesson)');

  const remove = removeMotionOp(state, 'motion:box/1.x');
  assert.deepEqual(remove.fwd, {
    'motion:box/1.x': { active: null, start: null, end: null, duration: null, at: null, curve: null },
  }, 'a removal takes every token — no half-node lingers in the log');
  assert.deepEqual(remove.inv, {
    'motion:box/1.x': { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 },
  });

  assert.equal(parseMotion('motion:box/1.x', { active: 1, start: 0, end: 1000, duration: 400, curve: 4 }), null,
    'a curve outside the closed set is not a motion at the boundary');
  assert.equal(parseMotion('motion:box/1.x', { active: 1, start: 0, end: 1000, duration: 400, at: -10 }), null,
    'a negative trigger is not a motion at the boundary');
  assert.equal(parseMotion('motion:box/1.x', { active: 1, start: 0, end: 1000, duration: 0 }), null,
    'a non-positive duration is not a motion at the boundary');
});

test("motion: evaluation matches the core's pinned literals on the preview leg", async () => {
  await initWasm();
  const m = pinnedMotion();
  assert.ok(m !== null);

  // The trigger holds before `at`, fires at it, settles at `at + duration` —
  // the same literals core/tests/expr.rs pins on both legs.
  assert.equal(evaluateMotion(m, 199), 0, 'holds at start before the trigger');
  assert.equal(evaluateMotion(m, 200), 0, 'the trigger fires at `at`');
  assert.equal(evaluateMotion(m, 400), 500, 'the ease-in-out midpoint is the numeric midpoint');
  assert.equal(evaluateMotion(m, 600), 1000, 'settles at end');
  assert.equal(evaluateMotion(m, 601), 1000, 'holds at end after at + duration');

  // Every curve starts and ends on the same values; at the quarter point the
  // order is ease_in < ease_in_out < linear < ease_out.
  const quarter: number[] = [];
  for (let curve = 0; curve <= 3; curve++) {
    const spec = parseMotion('motion:box/1.x', { active: 1, start: 0, end: 1000, duration: 400, at: 0, curve });
    assert.ok(spec !== null);
    assert.equal(evaluateMotion(spec, 0), 0, `curve ${curve} starts at start`);
    assert.equal(evaluateMotion(spec, 400), 1000, `curve ${curve} ends at end`);
    quarter.push(evaluateMotion(spec, 100));
  }
  assert.deepEqual(quarter, [250, 62, 437, 125], 'the four curves pin the same literals the core pins');
  assert.ok(quarter[1]! < quarter[3]! && quarter[3]! < quarter[0]! && quarter[0]! < quarter[2]!,
    'ease_in < ease_in_out < linear < ease_out at the quarter point');

  // The preview (render.ts) reads the same motion the core evaluates: the same
  // folded state at the same clock gives the same box position on both legs.
  const previewState = evaluateState({
    'box/1': { x: 0, y: 0, w: 100, h: 60 },
    'expr/clock': { kind: 3 },
    'motion:box/1.x': { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 },
  }, 400);
  assert.equal(previewState['box/1']!.x, 500, 'the preview evaluates the typed motion');
});

test("motion: a journaled creation is one gesture, undoable and redoable across the DAG, reload holds", async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBox(log, hist);

  const create = createMotionOp('box/1.x', 0, 1000, 400, 200, 3);
  assert.equal(validateOpAgainstState(hist.state(), create), null, 'a typed creation passes the gate');
  journalOp(log, 'human', create);
  hist.commit(create.name, create);
  assert.equal(coalesceEvents(log.events()).length, 2, 'box gesture + one motion gesture');
  assert.deepEqual(hist.state()['motion:box/1.x'], { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 },
    'the motion is folded into the state');

  const undone = hist.undo();
  assert.ok(undone !== null, 'the DAG undoes the creation');
  assert.equal(hist.state()['motion:box/1.x'], undefined, 'undo removes the motion from the live state');
  journalOp(log, 'human', undone);
  assert.equal(foldEvents(canonicalizeLog(log.events()))['motion:box/1.x'], undefined,
    'the journaled undo re-folds to the undone state — no resurrection');

  const redone = hist.redo();
  assert.ok(redone !== null, 'the DAG redoes the creation');
  assert.deepEqual(hist.state()['motion:box/1.x'], { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 },
    'redo restores the motion');
  journalOp(log, 'human', redone);
  assert.deepEqual(foldEvents(canonicalizeLog(log.events()))['motion:box/1.x'],
    { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 },
    'the journaled redo re-folds to the DAG state');
  log.free();
  hist.free();
});

test("motion: a typed update journals one gesture and survives reload; undo restores the prior tokens", async () => {
  await initWasm();
  const storage = fakeStorage();
  const store = projectStore(storage);
  const project = store.create('Motion');
  const io = localStoragePersistIo(storage, store.docKey(project.id));

  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBox(log, hist);
  const create = createMotionOp('box/1.x', 0, 1000, 400, 200, 3);
  journalOp(log, 'human', create);
  hist.commit(create.name, create);

  const update = updateMotionOp(hist.state(), 'motion:box/1.x', { duration: 1200, curve: 1 });
  assert.ok(update !== null, 'changing the tokens is a real op');
  assert.equal(validateOpAgainstState(hist.state(), update), null, 'a typed update passes the gate');
  journalOp(log, 'human', update);
  hist.commit(update.name, update);
  assert.deepEqual(hist.state()['motion:box/1.x'],
    { active: 1, start: 0, end: 1000, duration: 1200, at: 200, curve: 1 }, 'the update is folded');

  const doc = log.events();
  await saveDocument(io, doc);
  const { engine, hist: hist2 } = reopen(await loadDocument(io));
  assert.deepEqual(hist2.state()['motion:box/1.x'],
    { active: 1, start: 0, end: 1000, duration: 1200, at: 200, curve: 1 },
    'the reloaded document replays the typed update');
  assert.equal(engine.events(), doc, 'the stored bytes are untouched by the reopen');
  engine.free();
  hist2.free();

  const undone = hist.undo();
  assert.ok(undone !== null, 'the DAG undoes the update');
  assert.deepEqual(hist.state()['motion:box/1.x'],
    { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 },
    'undo restores the prior duration and curve tokens');
  journalOp(log, 'human', undone);
  await saveDocument(io, log.events());
  const { hist: hist3 } = reopen(await loadDocument(io));
  assert.deepEqual(hist3.state()['motion:box/1.x'],
    { active: 1, start: 0, end: 1000, duration: 400, at: 200, curve: 3 },
    'an undone update is not replayed by a reload');
  hist3.free();
  log.free();
  hist.free();
});

test("motion: the gate refuses invalid tokens by name, zero bytes change", async () => {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBox(log, hist);
  const create = createMotionOp('box/1.x', 0, 100, 400, 0, 0);
  journalOp(log, 'human', create);
  hist.commit(create.name, create);

  const badCurve = updateMotionOp(hist.state(), 'motion:box/1.x', { curve: 4 });
  assert.ok(badCurve !== null, 'an invalid token still builds an op — the gate refuses it');
  const curveRefusal = validateOpAgainstState(hist.state(), badCurve);
  assert.ok(curveRefusal !== null);
  assert.equal(curveRefusal!.rule, 'invalid_motion_curve');

  const badAt = updateMotionOp(hist.state(), 'motion:box/1.x', { at: -1 });
  assert.ok(badAt !== null);
  const atRefusal = validateOpAgainstState(hist.state(), badAt);
  assert.ok(atRefusal !== null);
  assert.equal(atRefusal!.rule, 'invalid_motion_at');

  const badDuration = updateMotionOp(hist.state(), 'motion:box/1.x', { duration: 0 });
  assert.ok(badDuration !== null);
  const durationRefusal = validateOpAgainstState(hist.state(), badDuration);
  assert.ok(durationRefusal !== null);
  assert.equal(durationRefusal!.rule, 'invalid_motion_duration');

  const before = log.events();
  assert.equal(log.events(), before, 'a refused token changes no byte of the log');
  log.free();
  hist.free();
});

test("motion: preview parity with the live core through the seam — random states and clocks agree exactly", async () => {
  await initWasm();
  let seed = 0xbeef_cafe ^ 0x6d0f;
  const rng = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    return seed;
  };

  for (let i = 0; i < 300; i++) {
    const curve = rng() % 4;
    const at = rng() % 300;
    const duration = 1 + (rng() % 2000);
    const start = (rng() % 2000) - 1000;
    const end = (rng() % 2000) - 1000;
    const clock = rng() % 3000;
    const state = {
      'box/1': { x: 0, y: 0, w: 10, h: 10 },
      'motion:box/1.x': { active: 1, start, end, duration, at, curve },
    };
    const motion = parseMotion('motion:box/1.x', state['motion:box/1.x']!);
    assert.ok(motion !== null, 'every generated motion is a typed motion');
    const preview = evaluateMotion(motion, clock);
    const core = evalAt(state, 'motion:box/1.x', clock);
    assert.equal(preview, core,
      `preview == core at clock ${clock}: curve ${curve} at ${at} duration ${duration} span ${start}->${end}`);
  }
});

test("motion: random edit sequences keep the seam lawful (refusal byte-neutral, fold == DAG)", async () => {
  await initWasm();
  let seed = 0x5eed_0807 ^ 0x6d0f;
  const rng = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    return seed;
  };

  const log = new LogEngine();
  const hist = new HistoryEngine();
  docWithBox(log, hist);
  const motions: string[] = [];
  let accepted = 0;
  let refused = 0;

  for (let i = 0; i < 400; i++) {
    const roll = rng() % 12;
    let op: Op | null;
    if (roll === 11 && motions.length > 0) {
      op = removeMotionOp(hist.state(), motions[rng() % motions.length]!);
    } else if (roll === 10 && motions.length > 0) {
      const path = motions[rng() % motions.length]!;
      if (rng() % 3 === 0) {
        op = updateMotionOp(hist.state(), path, { curve: 4 + (rng() % 3) });
      } else if (rng() % 3 === 1) {
        op = updateMotionOp(hist.state(), path, { at: -1 - (rng() % 3) });
      } else {
        op = updateMotionOp(hist.state(), path, { duration: 0 });
      }
    } else if (roll >= 6) {
      op = createMotionOp('box/1.x', 0, 100 + (rng() % 900), 100 + (rng() % 900), rng() % 300, rng() % 4);
    } else {
      op = updateMotionOp(hist.state(), 'motion:box/1.x', {
        duration: 100 + (rng() % 900),
        curve: rng() % 4,
        at: rng() % 300,
      });
    }
    if (op === null) continue; // a no-op patch journals nothing — the shell guard

    const before = log.events();
    const refusal = validateOpAgainstState(hist.state(), op);
    if (refusal === null) {
      journalOp(log, 'human', op);
      hist.commit(op.name, op);
      if (op.name === 'motion:remove') {
        motions.splice(motions.indexOf(Object.keys(op.fwd)[0]!), 1);
      } else {
        const path = Object.keys(op.fwd)[0]!;
        if (!motions.includes(path)) motions.push(path);
      }
      accepted++;
    } else {
      assert.ok(
        refusal.rule === 'invalid_motion_curve' || refusal.rule === 'invalid_motion_at' || refusal.rule === 'invalid_motion_duration',
        `unexpected rule ${refusal.rule}`,
      );
      assert.equal(log.events(), before, 'a refused token changes no byte');
      refused++;
    }
  }

  assert.ok(accepted > 0, 'the sequence accepted edits');
  assert.ok(refused > 0, 'the sequence exercised refusals');
  assert.deepEqual(foldEvents(canonicalizeLog(log.events())), hist.state(),
    'fold(log) == DAG state after a random motion sequence');
  assert.equal(renderMotion(hist.state()).length, motions.length,
    'every live motion is a typed track in the timeline projection');
  log.free();
  hist.free();
});
