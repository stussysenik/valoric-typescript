//! rung-03 — the motion round trip (openspec/changes/rung-03): a play or a
//! playhead drag in the running emitted app is document motion — typed ops
//! journaled through the closed seam (ts/motion/index.ts), folded into the
//! same state, read back by the core's evalAt, undone by the same undo,
//! replayed by the same reload. Refusals are named and byte-neutral; a
//! refused replay never kills the boot (T23).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  initWasm,
  LogEngine,
  HistoryEngine,
  foldEvents,
  canonicalizeLog,
  validateOpAgainstState,
  evalAt,
  coalesceEvents,
  type Op,
  type Refusal,
  type State,
} from './canvas/binding.ts';
import { replayLog, rebuildDag } from './persist.ts';
import { evaluateMotion, parseMotion, renderMotion } from './motion/index.ts';
import { emitReactFiles } from './adapters/react/index.ts';
import { HERO_MOTION, HERO_MOTION_PATH, HERO_NODE, HERO_ROOT, heroEvents } from '../apps/rung-03/document.ts';
import {
  clockAt,
  frameReadback,
  heroTimeline,
  seek,
  tickTo,
  undoOne,
  updateMotionTokens,
} from '../apps/rung-03/runtime.ts';

/** The grammar gate over a whole state: an empty op validates the candidate
 * state itself — the browser leg's validateState (ts/index.ts binds the node
 * leg; this seam binds the web build, same vocabulary). */
const EMPTY_OP: Op = { id: '', name: 'gate', fwd: {}, inv: {}, from: 0, to: 0 };
const validateState = (state: State): Refusal | null => validateOpAgainstState(state, EMPTY_OP);

/** Boot the hero through the runtime's own mount path: replay + rebuild. */
function bootHero(): { log: LogEngine; hist: HistoryEngine } {
  const log = new LogEngine();
  replayLog(heroEvents(), log);
  const hist = new HistoryEngine();
  assert.equal(rebuildDag(log, hist), null, 'the hero boots clean');
  return { log, hist };
}

/** The hero's typed motion, parsed from the folded state. */
function pinnedMotion(state: State) {
  const motion = parseMotion(HERO_MOTION_PATH, state[HERO_MOTION_PATH]!);
  assert.ok(motion !== null, 'the folded motion is a typed motion');
  return motion;
}

test('rung-03: the hero document folds grammar-valid with pinned motion literals and a kind: 3 clock', async () => {
  await initWasm();
  const doc = heroEvents();
  const state = foldEvents(doc);
  assert.equal(validateState(state), null, 'the hero folds grammar-valid');
  assert.equal(state['expr/clock']!['kind'], 3, 'the clock write carries kind: 3 (T23)');
  assert.deepEqual(state['motion:' + HERO_MOTION.target], {
    active: 1,
    start: HERO_MOTION.start,
    end: HERO_MOTION.end,
    duration: HERO_MOTION.duration,
    at: HERO_MOTION.at,
    curve: HERO_MOTION.curve,
  }, 'the timeline is one typed motion node with the pinned tokens');
  assert.equal(validateOpAgainstState({}, {
    id: '',
    name: 'gate-check',
    fwd: {},
    inv: {},
    from: 0,
    to: 0,
  }), null, 'the gate itself is armed (sanity)');
});

test('rung-03: the emit carries the motion projection deterministically', async () => {
  await initWasm();
  const state = foldEvents(heroEvents());
  const files = emitReactFiles(state, HERO_ROOT);
  assert.equal(files.length, 2, 'root + hero emit');
  const hero = files.find((f) => f.path === `${HERO_NODE}.jsx`);
  assert.ok(hero !== undefined, 'the hero file emits');
  assert.ok(hero.body.includes(`data-path="${HERO_NODE}"`), 'document identity survives the emit');
  assert.ok(hero.body.includes('data-motion="start:80,end:520,duration:600"'),
    'the motion projection rides the existing deterministic attribute');
  assert.deepEqual(emitReactFiles(state, HERO_ROOT), files, 'identical state -> identical bytes');
});

test('rung-03: the running app imports the rung runtime and the host page names the rung', async () => {
  await initWasm();
  const main = readFileSync(new URL('../apps/rung-03/main.tsx', import.meta.url), 'utf8');
  assert.ok(main.includes("from './runtime.ts'"), 'the emitted app imports the rung motion runtime');
  const html = readFileSync(new URL('../apps/rung-03/index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('rung-03'), 'the host page names the rung');
});

test('rung-03: play ticks and playhead drags journal valid clock ops; the readback is the core evalAt', async () => {
  await initWasm();
  const { log, hist } = bootHero();

  assert.equal(tickTo(log, hist, 250), null, 'a play tick journals cleanly');
  let state = hist.state();
  assert.equal(clockAt(state), 250, 'Play advanced the clock');
  assert.equal(validateState(foldEvents(canonicalizeLog(log.events()))), null, 'the folded log stays grammar-valid');

  const before = state;
  const op = coalesceEvents(log.events()).at(-1)!;
  assert.equal(validateOpAgainstState(before, op), null, 'the journaled tick op is valid per the seam');

  // Pinned quarter-point literals (curve 3, at 100, duration 600) — the exact
  // values the core's motion_value pins (core/tests/expr.rs, same literals).
  const dragged = [0, 100, 250, 400, 550, 700];
  for (const c of dragged) {
    assert.equal(seek(log, hist, c), null, `drag to ${c} journals cleanly`);
    const s = hist.state();
    assert.equal(clockAt(s), c, `the drag set the clock to ${c}`);
    const m = pinnedMotion(s);
    assert.equal(frameReadback(s, c), evalAt(s, HERO_MOTION_PATH, c), 'readback is evalAt, never a second easing');
    assert.equal(frameReadback(s, c), evaluateMotion(m, c), 'readback mirrors the closed seam at the same clock');
  }
  assert.deepEqual(dragged.map((c) => frameReadback(hist.state(), c)),
    [80, 80, 135, 300, 465, 520], 'the core pinned literals hold at the quarter points');
});

test('rung-03: the timeline the app draws is a read of the document motion nodes', async () => {
  await initWasm();
  const { log, hist } = bootHero();
  const drawn = heroTimeline(hist.state());
  assert.deepEqual(drawn, renderMotion(hist.state()), 'the drawn timeline equals the folded motion nodes');
  assert.equal(drawn.length, 1);
  assert.deepEqual(
    { start: drawn[0]!.start, end: drawn[0]!.end, duration: drawn[0]!.duration, at: drawn[0]!.at, curve: drawn[0]!.curve },
    { start: 80, end: 520, duration: 600, at: 100, curve: 'ease-in-out' },
    'the drawn range is the document trigger, duration, curve, and end — nothing invented',
  );
  log.free();
  hist.free();
});

test('rung-03: one undo restores the pre-drag timeline and is a journaled human write', async () => {
  await initWasm();
  const { log, hist } = bootHero();
  const preDrag = hist.state();
  assert.equal(seek(log, hist, 400), null, 'the drag journals');
  assert.equal(clockAt(hist.state()), 400, 'the clock moved');

  const undone = undoOne(log, hist);
  assert.ok(undone !== null, 'one undo exists for the drag');
  assert.deepEqual(hist.state()['expr/clock'], { kind: 3, value: 0 }, 'the clock is back at zero');
  assert.deepEqual(hist.state()[HERO_MOTION_PATH], preDrag[HERO_MOTION_PATH], 'the motion tokens are untouched');
  const lastLine = log.events().trim().split('\n').at(-1)!;
  assert.equal(JSON.parse(lastLine)['w'], 'human', 'the undo is a journaled w:"human" write');
  log.free();
  hist.free();
});

test('rung-03: a reload replays byte-identically and boots clean', async () => {
  await initWasm();
  const { log, hist } = bootHero();
  seek(log, hist, 250);
  seek(log, hist, 550);
  undoOne(log, hist);
  const doc = log.events();

  const engine = new LogEngine();
  replayLog(doc, engine);
  const hist2 = new HistoryEngine();
  assert.equal(rebuildDag(engine, hist2), null, 'the replay boots clean');
  assert.equal(engine.events(), doc, 'reload replays byte-identically');
  assert.deepEqual(hist2.state(), foldEvents(doc), 'the reopened document folds to the same state');
  engine.free();
  hist2.free();
  log.free();
  hist.free();
});

test('rung-03: a refused token changes no byte and names the refusal', async () => {
  await initWasm();
  const { log, hist } = bootHero();

  const before = log.events();
  const neg = seek(log, hist, -5);
  assert.deepEqual(neg, { rule: 'invalid_motion_at', path: 'expr/clock' }, 'a negative playhead is refused by name');
  assert.equal(log.events(), before, 'the refused drag changes no byte');

  const curve = updateMotionTokens(log, hist, { curve: 4 });
  assert.ok(curve.refusal !== null && curve.refusal.rule === 'invalid_motion_curve', 'an out-of-set curve is refused by name');
  const at = updateMotionTokens(log, hist, { at: -1 });
  assert.ok(at.refusal !== null && at.refusal.rule === 'invalid_motion_at', 'a negative trigger is refused by name');
  const duration = updateMotionTokens(log, hist, { duration: 0 });
  assert.ok(duration.refusal !== null && duration.refusal.rule === 'invalid_motion_duration', 'a zero duration is refused by name');
  assert.equal(updateMotionTokens(log, hist, { curve: 3, at: 100, duration: 600 }).op, null,
    'a patch that changes nothing is not an op — nothing journals');
  assert.equal(log.events(), before, 'a refused or no-op token changes no byte');

  // T23 at the gate: a clock write without kind: 3 on a clock-less state is
  // refused by name before any append.
  const clockless = {
    [HERO_ROOT]: { tag: 0 },
    [HERO_NODE]: { tag: 0, x: 80, y: 160, w: 120, h: 120 },
  };
  const kindless: Op = {
    id: '',
    name: 'clock:set',
    fwd: { 'expr/clock': { value: 9 } },
    inv: { 'expr/clock': { value: null } },
    from: 0,
    to: 0,
  };
  const refusal = validateOpAgainstState(clockless, kindless);
  assert.ok(refusal !== null && refusal.rule === 'missing_kind', 'the gate names the kind-less clock write');
  log.free();
  hist.free();
});

test('rung-03: a refused replay never kills the boot (T23)', async () => {
  await initWasm();
  const hostile = new LogEngine();
  hostile.append(1000, 'human', 'mark_open', HERO_ROOT, {});
  hostile.append(1010, 'human', 'set', HERO_ROOT, { tag: 0 });
  hostile.append(1020, 'human', 'mark_close', HERO_ROOT, {});
  hostile.append(1030, 'human', 'mark_open', HERO_NODE, {});
  hostile.append(1040, 'human', 'set', HERO_NODE, { tag: 0, x: 80, y: 160, w: 120, h: 120 });
  hostile.append(1050, 'human', 'mark_close', HERO_NODE, {});
  hostile.append(1060, 'human', 'mark_open', 'expr/clock', {});
  hostile.append(1070, 'human', 'set', 'expr/clock', { value: 0 });
  hostile.append(1080, 'human', 'mark_close', 'expr/clock', {});
  const doc = hostile.events();
  hostile.free();

  const engine = new LogEngine();
  replayLog(doc, engine);
  const hist = new HistoryEngine();
  assert.deepEqual(rebuildDag(engine, hist), { rule: 'missing_kind', path: 'expr/clock' },
    'the refusal is named, never a throw');
  assert.deepEqual(hist.state(), { [HERO_ROOT]: { tag: 0 }, [HERO_NODE]: { tag: 0, x: 80, y: 160, w: 120, h: 120 } },
    'the valid prefix before the refusal still enters the DAG');
  assert.equal(engine.events(), doc, 'the log is byte-neutral under a refused replay');
  engine.free();
  hist.free();
});
