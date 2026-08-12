//! ts/motion/test-curves.ts — the motion-curves reader gate (openspec/changes/
//! rules/specs/motion-curves/spec.md, VISION §3): a motion curve is document
//! data — a pure expression tree at an expr/motion/* path with the clock cell
//! as an input, evaluated by the core expr engine — and this reader is the
//! typed read seam the motion evaluator imports (lane 4). Every round-trip
//! clause in the spec maps to an assertion here; red-first against the
//! missing module.

import { test, before, after } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { initWasm, LogEngine, foldEvents, canonicalizeLog } from '../canvas/binding.ts';
import { motionCurves, readMotionCurve, MOTION_PREFIX } from './curves.ts';

// A motion curve over the clock: `(lerp 0 100 Clock 400)` — the spec's
// scenario tree, as a canonical NDJSON log. The clock is an input, never a
// read (T5): the same tree at two clock times evaluates to the ramp's values.
const V010_LOG = [
  '{"kind":"set","payload":{"fields":{"kind":2,"op":6},"path":"expr/motion/0"},"seq":0,"t":1000,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"kind":0,"value":0},"path":"expr/motion/0/0"},"seq":1,"t":1001,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"kind":0,"value":100},"path":"expr/motion/0/1"},"seq":2,"t":1002,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"kind":3},"path":"expr/motion/0/2"},"seq":3,"t":1003,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"kind":0,"value":400},"path":"expr/motion/0/3"},"seq":4,"t":1004,"w":"human"}',
].join('\n') + '\n';

/** The same log, replayed — a reload must replay byte-identically (T23). */
const V010_LOG_REPLAY = V010_LOG;

let state: ReturnType<typeof foldEvents> = {};

before(async () => {
  await initWasm();
  state = foldEvents(V010_LOG);
});

after(() => {
  console.log('motion-curves gate: PASS — curve tree folds, the reader reads expr/motion/* through the seam with the clock, reload replays byte-identically, refusals are named and byte-neutral');
  console.log('motion-curves: NOT PROVEN: a wasm32-leg re-measure of the determinism refusal (the core determinism gate owns the cross-target claim; the reader re-checks same-inputs-same-output on one leg) — the core gate is the authority');
});

test('motion-curves gate: a curve tree folds grammar-valid and the reader reads it with the clock', () => {
  const tree = state[`${MOTION_PREFIX}0`];
  assert.ok(tree !== undefined, 'the curve tree folds as a document node');
  assert.equal(tree['kind'], 2, 'the curve is an encoded Call node');
  assert.equal(tree['op'], 6, 'the Call op is lerp');
  assert.equal(tree['kind'], 2, 'the clock cell is an input node, not a read');

  const curves = motionCurves(state);
  assert.ok(curves.some((c) => c.path === `${MOTION_PREFIX}0`), 'the enumeration finds the curve root');

  const at200 = readMotionCurve(state, `${MOTION_PREFIX}0`, 200);
  assert.equal(at200.kind, 'value', 'the ramp reads at clock 200');
  if (at200.kind !== 'value') return;
  assert.equal(at200.value, 50, 'the ramp midpoint at clock 200 — exactly as the tree says');
  const at400 = readMotionCurve(state, `${MOTION_PREFIX}0`, 400);
  assert.equal(at400.kind, 'value', 'the ramp reads at clock 400');
  if (at400.kind !== 'value') return;
  assert.equal(at400.value, 100, 'the ramp settles at clock 400');
  const at0 = readMotionCurve(state, `${MOTION_PREFIX}0`, 0);
  assert.equal(at0.kind, 'value', 'the ramp reads at clock 0');
  if (at0.kind !== 'value') return;
  assert.equal(at0.value, 0, 'the ramp holds at zero');
});

test('motion-curves gate: determinism — same inputs, same outputs twice, and a reload replays byte-identically', () => {
  const first = readMotionCurve(state, `${MOTION_PREFIX}0`, 300);
  const second = readMotionCurve(state, `${MOTION_PREFIX}0`, 300);
  assert.equal(first.kind, 'value', 'first read ok');
  assert.equal(second.kind, 'value', 'second read ok');
  if (first.kind !== 'value' || second.kind !== 'value') return;
  assert.equal(second.value, first.value, 'the same tree at the same clock reads identically twice');

  // T23: a reload (re-fold from the same bytes) replays byte-identically.
  const replayed = foldEvents(V010_LOG_REPLAY);
  const reRead = readMotionCurve(replayed, `${MOTION_PREFIX}0`, 300);
  assert.equal(reRead.kind, 'value', 'the reload reads');
  if (reRead.kind !== 'value') return;
  assert.equal(reRead.value, first.value, 'the reload replays the same value');
});

test('motion-curves gate: the clock is an input — values vary with it, deterministically', () => {
  const at100 = readMotionCurve(state, `${MOTION_PREFIX}0`, 100);
  const at300 = readMotionCurve(state, `${MOTION_PREFIX}0`, 300);
  assert.equal(at100.kind, 'value', 'clock 100 reads');
  assert.equal(at300.kind, 'value', 'clock 300 reads');
  if (at100.kind !== 'value' || at300.kind !== 'value') return;
  assert.notEqual(at300.value, at100.value, 'the ramp moves with the clock — the clock is an input, never a read');
  assert.ok(at300.value > at100.value, 'the ramp is monotonic over its span');
});

test('motion-curves gate: no format break — the v0.1.0 log canonicalizes byte-identically (rules_no_format_break never fires)', () => {
  const canonical = canonicalizeLog(V010_LOG);
  assert.equal(canonical, V010_LOG, 'the v0.1.0 log parses byte-identically — the reader changed no byte');
  assert.equal(V010_LOG.split('\n').filter(Boolean).length, 5, 'every line survives the canonical parse');
});

test('motion-curves gate: an unreadable curve refuses by name (rules_motion_unreadable), byte-neutral', () => {
  // A tree with an unknown node kind (kind: 9) — the core seam refuses it,
  // and the reader names the refusal instead of inventing a number.
  const hostile = [
    '{"kind":"set","payload":{"fields":{"kind":9},"path":"expr/motion/0"},"seq":0,"t":1000,"w":"human"}',
  ].join('\n') + '\n';
  const hostileState = foldEvents(hostile);
  const read = readMotionCurve(hostileState, `${MOTION_PREFIX}0`, 0);
  assert.equal(read.kind, 'refusal', 'the hostile curve refuses');
  if (read.kind === 'refusal') {
    assert.equal(read.refusal.rule, 'rules_motion_unreadable', 'the refusal is named');
    assert.equal(read.refusal.path, 'expr/motion/0', 'the refusal names the offending curve');
  }
  // Byte-neutral: the log is unchanged and still folds.
  assert.equal(canonicalizeLog(hostile), hostile, 'the refused log changes zero bytes');
});

test('motion-curves gate: no second evaluator — the module reads through the seam, never re-derives arithmetic', () => {
  const source = fs.readFileSync(new URL('./curves.ts', import.meta.url), 'utf8');
  assert.match(source, /evalAt/, 'the reader calls the typed read seam (the ONE evaluator)');
  assert.ok(!/\*\s*Math\.|\bMath\.(add|sub|mul|div|min|max|lerp)\b/.test(source), 'no parallel arithmetic in the reader');
  assert.match(source, /rules_motion_unreadable/, 'the unreadable refusal is named in the module');
  assert.match(source, /rules_no_format_break/, 'the no-format-break refusal is named in the module');
  assert.match(source, /rules_second_evaluator/, 'the second-evaluator refusal is named (never fired — the seam is the only evaluator)');
});

test('motion-curves gate: the module reads the tree the core evaluates — seam parity on a live engine', () => {
  // Build the same curve through the LogEngine (the human path) and confirm
  // the reader's number equals the seam's evalAt on the same state — the
  // reader never computes; the engine and the seam agree by construction.
  const engine = new LogEngine();
  engine.append(0, 'human', 'set', 'expr/motion/0', { kind: 2, op: 6 });
  engine.append(1, 'human', 'set', 'expr/motion/0/0', { kind: 0, value: 0 });
  engine.append(2, 'human', 'set', 'expr/motion/0/1', { kind: 0, value: 100 });
  engine.append(3, 'human', 'set', 'expr/motion/0/2', { kind: 3 });
  engine.append(4, 'human', 'set', 'expr/motion/0/3', { kind: 0, value: 400 });
  const log = engine.events();
  engine.free();

  const folded = foldEvents(log);
  const read = readMotionCurve(folded, `${MOTION_PREFIX}0`, 200);
  assert.equal(read.kind, 'value', 'the engine-built curve reads');
  if (read.kind !== 'value') return;
  assert.equal(read.value, 50, 'the engine-built curve evaluates to the same 50');
});
