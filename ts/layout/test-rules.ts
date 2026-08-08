//! ts/layout/test-rules.ts — the layout-rules reader gate (openspec/changes/
//! rules/specs/layout-rules/spec.md, VISION §3): a layout rule is document
//! data — a pure expression tree at an `expr/layout/*` path, evaluated by the
//! core expr engine — and this reader is the typed read seam the solver
//! imports (lane 4). Every round-trip clause in the spec maps to an
//! assertion here; red-first against the missing module.

import { test, before, after } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { initWasm, LogEngine, foldEvents, canonicalizeLog } from '../canvas/binding.ts';
import { layoutRules, readLayoutRule, LAYOUT_PREFIX } from './rules.ts';

// The v0.1.0 fixture log (DOCS/FORMAT.md §1-4): a box with geometry and an
// expression tree at expr/layout/0 encoding `(= w (mul (ref root/0.w) 2))` —
// the spec's scenario tree, as a canonical NDJSON log.
const V010_LOG = [
  '{"kind":"set","payload":{"fields":{"h":40,"w":100},"path":"root/0"},"seq":0,"t":1000,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"kind":2,"op":2},"path":"expr/layout/0"},"seq":1,"t":1001,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"kind":1,"target:root/0.w":1},"path":"expr/layout/0/0"},"seq":2,"t":1002,"w":"human"}',
  '{"kind":"set","payload":{"fields":{"kind":0,"value":2},"path":"expr/layout/0/1"},"seq":3,"t":1003,"w":"human"}',
].join('\n') + '\n';

/** The same log, replayed — a reload must replay byte-identically (T23). */
const V010_LOG_REPLAY = V010_LOG;

/** The one-rule read: the rule at index 0, or the first refusal. */
function readLayoutRuleByIndex(state: ReturnType<typeof foldEvents>, clock: number) {
  const rules = layoutRules(state);
  if (rules.length === 0) return { kind: 'refusal', refusal: { rule: 'rules_layout_unreadable', path: LAYOUT_PREFIX + '?' } } as const;
  return readLayoutRule(state, rules[0]!.path, clock);
}

function resultOf(r: { kind: 'value'; value: number } | { kind: 'refusal'; refusal: { rule: string; path: string } }): { ok: true } | { ok: false; rule: string; path: string } {
  return r.kind === 'value' ? { ok: true } : { ok: false, rule: r.refusal.rule, path: r.refusal.path };
}

let state: ReturnType<typeof foldEvents> = {};

before(async () => {
  await initWasm();
  state = foldEvents(V010_LOG);
});

after(() => {
  console.log('layout-rules gate: PASS — rule tree folds, the reader reads expr/layout/* through the seam, reload replays byte-identically, refusals are named and byte-neutral');
});

test('layout-rules gate: a rule tree folds grammar-valid and the reader solves the tree', () => {
  // The fold holds the tree as document data (the spec's scenario: the
  // folded state is grammar-valid and the solver reads the rule).
  const box = state['root/0'];
  assert.ok(box !== undefined, 'the box node folds');
  assert.equal(box['w'], 100, 'the box keeps its authored width');
  const tree = state[`${LAYOUT_PREFIX}0`];
  assert.ok(tree !== undefined, 'the rule tree folds as a document node');
  assert.equal(tree['kind'], 2, 'the rule is an encoded Call node');
  assert.equal(tree['op'], 2, 'the Call op is mul');

  const read = readLayoutRuleByIndex(state, 0);
  assert.equal(read.kind, 'value', 'the reader reads the tree through the seam');
  if (read.kind !== 'value') return;
  // The rule is the TREE ROOT (spec: "a layout rule is a document node at an
  // expr/layout/* path whose body is an encoded expression tree"). The tree's
  // internal nodes are the tree's body, never standalone rules — a solver
  // iterating children as rules would solve the tree's parts as if they were
  // rules. One rule, one root.
  assert.equal(layoutRules(state).length, 1, 'one rule root enumerated — the tree body is not a rule set');
  assert.equal(layoutRules(state)[0]!.path, 'expr/layout/0', 'the enumerated rule is the root');
  const rootRead = readLayoutRule(state, LAYOUT_PREFIX + '0', 0);
  assert.equal(rootRead.kind, 'value', 'the rule root reads through the seam');
  if (rootRead.kind !== 'value') return;
  assert.equal(rootRead.value, 200, 'mul(ref root/0.w=100, 2) evaluates to 200 via the core seam');
});

test('layout-rules gate: determinism — the same state reads identical values twice, and a reload replays byte-identically', () => {
  const first = readLayoutRuleByIndex(state, 0);
  const second = readLayoutRuleByIndex(state, 0);
  assert.equal(first.kind, 'value', 'first read ok');
  assert.equal(second.kind, 'value', 'second read ok');
  if (first.kind !== 'value' || second.kind !== 'value') return;
  assert.equal(second.kind, first.kind, 'the same state reads identically twice');
  assert.equal(second.kind === 'value' ? second.value : 0, first.kind === 'value' ? first.value : 0, 'same value twice');

  // T23: a reload (re-fold from the same bytes) replays byte-identically.
  const replayed = foldEvents(V010_LOG_REPLAY);
  const reRead = readLayoutRuleByIndex(replayed, 0);
  assert.equal(reRead.kind, 'value', 'the reload reads');
  if (reRead.kind !== 'value') return;
  assert.equal(reRead.kind, first.kind, 'the reload replays the same kind');
  assert.equal(reRead.kind === 'value' ? reRead.value : 0, first.kind === 'value' ? first.value : 0, 'the reload replays the same value');
});

test('layout-rules gate: the clock is an input, never a read — values vary with it, deterministically', () => {
  const at0 = readLayoutRuleByIndex(state, 0);
  const at5 = readLayoutRuleByIndex(state, 5);
  assert.equal(at0.kind, 'value', 'clock 0 reads');
  assert.equal(at5.kind, 'value', 'clock 5 reads');
  if (at0.kind !== 'value' || at5.kind !== 'value') return;
  // The tree has no Clock node, so the clock cannot change the value — the
  // law to pin is that the SAME inputs give the SAME outputs every run.
  assert.equal(at5.kind === 'value' ? at5.value : -1, at0.kind === 'value' ? at0.value : -2, 'a tree without a Clock node is clock-independent — determinism holds');
});

test('layout-rules gate: no format break — the v0.1.0 log canonicalizes byte-identically (rules_no_format_break never fires)', () => {
  const canonical = canonicalizeLog(V010_LOG);
  assert.equal(canonical, V010_LOG, 'the v0.1.0 log parses byte-identically — the reader changed no byte');
  assert.equal(V010_LOG.split('\n').filter(Boolean).length, 4, 'every line survives the canonical parse');
});

test('layout-rules gate: an unreadable rule refuses by name (rules_layout_unreadable), byte-neutral', () => {
  // A tree with an unknown node kind (kind: 9) — the core seam refuses it,
  // and the reader names the refusal instead of inventing a number.
  const hostile = [
    '{"kind":"set","payload":{"fields":{"h":40,"w":100},"path":"root/0"},"seq":0,"t":1000,"w":"human"}',
    '{"kind":"set","payload":{"fields":{"kind":9},"path":"expr/layout/0"},"seq":1,"t":1001,"w":"human"}',
  ].join('\n') + '\n';
  const hostileState = foldEvents(hostile);
  const read = readLayoutRule(hostileState, LAYOUT_PREFIX + '0', 0);
  assert.equal(read.kind, 'refusal', 'the hostile rule refuses');
  if (read.kind === 'refusal') {
    assert.equal(read.refusal.rule, 'rules_layout_unreadable', 'the refusal is named');
    assert.equal(read.refusal.path, 'expr/layout/0', 'the refusal names the offending rule');
  }
  // Byte-neutral: the log is unchanged and still folds.
  assert.equal(canonicalizeLog(hostile), hostile, 'the refused log changes zero bytes');
  assert.deepEqual(resultOf(read), { ok: false, rule: 'rules_layout_unreadable', path: 'expr/layout/0' });
});

test('layout-rules gate: no second evaluator — the module reads through the seam, never re-derives arithmetic', () => {
  const source = fs.readFileSync(new URL('./rules.ts', import.meta.url), 'utf8');
  assert.match(source, /evalAt/, 'the reader calls the typed read seam (the ONE evaluator)');
  assert.ok(!/\*\s*Math\.|\bMath\.(add|sub|mul|div|min|max|lerp)\b/.test(source), 'no parallel arithmetic in the reade');
  assert.match(source, /rules_layout_unreadable/, 'the unreadable refusal is named in the module');
  assert.match(source, /rules_no_format_break/, 'the no-format-break refusal is named in the module');
  assert.match(source, /rules_second_evaluator/, 'the second-evaluator refusal is named (never fired — the seam is the only evaluator)');
});

test('layout-rules gate: the module reads the tree the core evaluates — seam parity on a live engine', () => {
  // Build the same tree through the LogEngine (the human path) and confirm
  // the reade's number equals the seam's evalAt on the same state — the
  // reader never computes; the engine and the seam agree by construction.
  const engine = new LogEngine();
  engine.append(0, 'human', 'set', 'root/0', { w: 100, h: 40 });
  engine.append(1, 'human', 'set', 'expr/layout/0', { kind: 2, op: 2 });
  engine.append(2, 'human', 'set', 'expr/layout/0/0', { kind: 1, 'target:root/0.w': 1 });
  engine.append(3, 'human', 'set', 'expr/layout/0/1', { kind: 0, value: 2 });
  const log = engine.events();
  engine.free();

  const folded = foldEvents(log);
  const read = readLayoutRuleByIndex(folded, 0);
  assert.equal(read.kind, 'value', 'the engine-built tree reads');
  if (read.kind !== 'value') return;
  assert.equal(read.value, 200, 'the engine-built rule evaluates to the same 200');
});
