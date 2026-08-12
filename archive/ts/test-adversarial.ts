//! product-horizon: "Add bounded computation and explicit sandbox seam" — the
//! browser-leg proof. The core's adversarial corpus and budget are proven on
//! both legs in core/tests/adversarial.rs (wasm-pack runs the same file); this
//! file proves the *binding* surfaces the same termination: every hostile
//! state evaluates to a number or throws a named refusal, within a wall-clock
//! budget, through the pkg-web wasm leg the served surface actually uses.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, evalAt, foldEvents, canonicalizeLog, coalesceEvents, type State } from './canvas/binding.ts';

/** The same hostile shapes the core corpus builds — a deep call chain, a
 * reference cycle, a self-ref, a wire cycle, and unknown tokens. The full
 * generated corpus lives in core/tests/adversarial.rs; this seam mirrors the
 * shapes so the browser leg cannot silently diverge from the core's. */
function hostileStates(): readonly (readonly [string, State])[] {
  const deep: Record<string, Record<string, number>> = {};
  let cur = 'expr/root';
  for (let i = 0; i < 200; i++) {
    deep[cur] = { kind: 2, op: 0 };
    deep[`${cur}/1`] = { kind: 0, value: 1 };
    cur = `${cur}/0`;
  }
  deep[cur] = { kind: 0, value: 7 };
  const state = deep as State;

  return [
    ['deep-call-chain', state],
    [
      'ref-cycle',
      {
        'expr/r0': { kind: 1, 'target:expr/r1.value': 1 },
        'expr/r1': { kind: 1, 'target:expr/r0.value': 1 },
      },
    ],
    ['self-ref', { 'expr/r0': { kind: 1, 'target:expr/r0.value': 1 } }],
    [
      'wire-cycle',
      {
        a: { x: 1 },
        b: { x: 2 },
        'wire:a.x->b.x': { active: 1 },
        'wire:b.x->a.x': { active: 1 },
      },
    ],
    ['unknown-kind', { 'expr/bad': { kind: 99 } }],
    ['unknown-op', { 'expr/bad': { kind: 2, op: 99 } }],
    ['missing-kind', { 'expr/bad': {} }],
    ['missing-op', { 'expr/bad': { kind: 2 } }],
    ['wrong-arity', { 'expr/bad': { kind: 2, op: 0 }, 'expr/bad/0': { kind: 0, value: 1 } }],
    ['wrong-arity-lerp', { 'expr/bad': { kind: 2, op: 6 }, 'expr/bad/0': { kind: 0, value: 0 }, 'expr/bad/1': { kind: 0, value: 1 }, 'expr/bad/2': { kind: 0, value: 2 } }],
    ['bad-motion', { 'motion:a.x': { active: 1, start: 0, end: 10, duration: 0 }, a: { x: 1 } }],
    ['bad-curve', { 'motion:a.x': { active: 1, start: 0, end: 10, duration: 5, curve: 9 }, a: { x: 1 } }],
    ['negative-at', { 'motion:a.x': { active: 1, start: 0, end: 10, duration: 5, at: -1 }, a: { x: 1 } }],
    ['orphan-wire', { 'wire:a.x->nowhere.y': { active: 1 } }],
    [
      'motion-wire-chain',
      {
        b: { x: 10, y: 20 },
        'motion:b.y': { active: 1, start: 0, end: 100, duration: 50 },
        'wire:b.x->b.y': { active: 1 },
      },
    ],
    // Div-by-zero and the max-representable arithmetic: the exact i64::MAX
    // overflow is proven natively in core/tests/adversarial.rs (the JSON
    // bridge cannot carry i64::MAX — Numbers stop at 2^53). What the browser
    // leg must mirror is the property: the same shape terminates with a
    // value or a named refusal, never a hang and never a wrong number.
    ['div-by-zero', { 'expr/bad': { kind: 2, op: 3 }, 'expr/bad/0': { kind: 0, value: 1 }, 'expr/bad/1': { kind: 0, value: 0 } }],
    ['max-arithmetic-add', { 'expr/bad': { kind: 2, op: 0 }, 'expr/bad/0': { kind: 0, value: 9007199254740991 }, 'expr/bad/1': { kind: 0, value: 1 } }],
    ['max-arithmetic-mul', { 'expr/bad': { kind: 2, op: 2 }, 'expr/bad/0': { kind: 0, value: 9007199254740991 }, 'expr/bad/1': { kind: 0, value: 2 } }],
  ];
}

test('adversarial seam: the browser leg terminates with a number or a named refusal, within budget', async () => {
  await initWasm();
  const started = Date.now();
  const shapes = hostileStates();
  assert.ok(shapes.length > 0, 'the seam corpus must not be empty');

  for (const [name, state] of shapes) {
    // Every evalAt round-trips the full state JSON through the pkg-web bridge
    // (~10ms per call for the deep chain's 93KB), so visiting all 401 paths is
    // itself quadratic-ish work. Sample exactly like the core corpus test
    // (core/tests/adversarial.rs): a stride over paths above 300, keeping the
    // root (tree width) and the deep tail (the depth bound) in the sample.
    const all = Object.keys(state);
    const sampled = all.length > 300 ? all.filter((_, i) => i % Math.max(1, Math.floor(all.length / 64)) === 0) : all;
    for (const path of sampled) {
      let outcome: 'value' | 'refusal' = 'value';
      try {
        const value = evalAt(state, path, 0);
        assert.ok(Number.isFinite(value), `${name}: evalAt(${path}) returned a non-finite value`);
      } catch (err) {
        outcome = 'refusal';
        const message = err instanceof Error ? err.message : String(err);
        assert.ok(message.length > 0, `${name}: evalAt(${path}) threw without a name`);
      }
      // Both outcomes are legitimate; the proof is that the call RETURNS.
      void outcome;
    }
  }

  // The budget: the sampled corpus must finish fast on the browser leg.
  // Measured baseline after sampling: ~1.2s; 5s is a real tripwire — an
  // unbounded or exponential regression hangs long past it, and a quadratic
  // one trips this before a tab dies.
  const elapsed = Date.now() - started;
  assert.ok(elapsed < 5_000, `adversarial seam took ${elapsed}ms — the bound is gone`);
});

test('adversarial seam: deep chains and cycles are named, not silent', async () => {
  await initWasm();
  const deep: Record<string, Record<string, number>> = {};
  let cur = 'expr/root';
  for (let i = 0; i < 200; i++) {
    deep[cur] = { kind: 2, op: 0 };
    deep[`${cur}/1`] = { kind: 0, value: 1 };
    cur = `${cur}/0`;
  }
  deep[cur] = { kind: 0, value: 7 };
  const state = deep as State;

  // The depth bound holds on the browser leg: a path deep enough to hit the
  // bound must refuse with the cycle name, never return a wrong number.
  let refused = false;
  try {
    evalAt(state, 'expr/root', 0);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    assert.match(message, /cycle|depth|arity/i, 'a hostile deep chain must refuse by name');
    refused = true;
  }
  assert.ok(refused, 'a 200-deep chain must refuse on the browser leg');

  // A plain value evaluates to a plain number on the same leg.
  const plain = evalAt({ 'expr/lit': { kind: 0, value: 7 } }, 'expr/lit', 0);
  assert.equal(plain, 7);
});

// --- Malformed logs through the browser leg (lane 24, slice D) --------------
// The seam law (core/src/canonical.rs parse_log_strict, the durable path's
// contract): a line is complete iff a newline follows it. A corrupt COMPLETE
// line refuses by name with a byte offset — never a silent truncation of the
// events after it. Only the final unterminated line is the torn tail (the
// store's interrupted write) and is dropped (DOCS/FORMAT.md §1).

const GOOD_SET = '{"seq":0,"t":1,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":5}}}';

const malformedLogs: readonly (readonly [string, string])[] = [
  ['empty', ''],
  ['torn-tail', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","p`],
  ['garbage-first', 'not json at all'],
  ['garbage-mid', `${GOOD_SET}\ngarbage\n${GOOD_SET}`],
  ['null-line', 'null'],
  ['array-line', '[1,2,3]'],
  ['number-line', '42'],
  ['float-value', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":1.5}}}`],
  ['string-value', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":"ten"}}}`],
  ['bool-value', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":true}}}`],
  ['missing-payload', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set"}`],
  ['missing-path', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"fields":{"x":1}}}`],
  ['missing-fields', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"box/1"}}`],
  ['unknown-writer', `${GOOD_SET}\n{"seq":1,"t":2,"w":"robot","kind":"set","payload":{"path":"box/1","fields":{"x":1}}}`],
  ['unknown-kind', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"rename","payload":{"path":"box/1","fields":{"x":1}}}`],
  // The event law: nulls ride only on kind `remove` — a set with nulls cuts.
  ['set-with-null', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":null}}}`],
  ['remove-with-value', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"remove","payload":{"path":"box/1","fields":{"x":5}}}`],
  ['mark-with-fields', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"mark_open","payload":{"path":"box/1","fields":{"x":1}}}`],
  ['unbalanced-marks', '{"seq":0,"t":1,"w":"human","kind":"mark_open","payload":{"path":"box/1","fields":{}}}'],
  ['duplicate-seq', `${GOOD_SET}\n${GOOD_SET.replace('"x":5', '"x":6')}`],
  ['i64-max', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":9223372036854775807}}}`],
  ['i64-min', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"box/1","fields":{"x":-9223372036854775808}}}`],
  ['deep-path', `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"${'a/'.repeat(500)}b","fields":{"x":1}}}`],
];

/** A refusal is named: the strict parse's error carries the law's vocabulary. */
function namedRefusal(err: unknown): boolean {
  return /line at byte|parse|invalid|expected/i.test(String(err));
}

test('adversarial seam: malformed logs refuse by name or fold as torn — nothing hangs, nothing wraps, within budget', async () => {
  await initWasm();
  const started = Date.now();
  for (const [name, log] of malformedLogs) {
    // The boundary contract (parse_log_strict, the durable path's law): a
    // line is complete iff a '\n' follows it; a corrupt COMPLETE line refuses
    // by name. Only the final unterminated line is the torn tail (the store's
    // interrupted write) and is dropped (FORMAT.md §1). Either way the seam
    // returns: never hangs, never wraps, never truncates silently.
    const lines = log.split('\n');
    // Every line except the final unterminated one keeps its newline — that
    // is what makes it COMPLETE, and completeness is what the refusal
    // contract keys on.
    const completePart = lines.slice(0, lines.length - 1).map((l) => l + '\n').join('');
    let completeClean = true;
    try {
      canonicalizeLog(completePart);
    } catch {
      completeClean = false;
    }
    if (completeClean) {
      const state = foldEvents(log);
      assert.ok(state !== null && typeof state === 'object', `${name}: a torn-tail log must fold to a state`);
      const canon = canonicalizeLog(log);
      assert.deepEqual(foldEvents(canon), state, `${name}: canonicalize must preserve the torn-tail fold`);
    } else {
      assert.throws(
        () => foldEvents(log),
        namedRefusal,
        `${name}: a corrupt complete line refuses by name, never the silent prefix`,
      );
      assert.throws(
        () => canonicalizeLog(log),
        namedRefusal,
        `${name}: canonicalize refuses the same line`,
      );
    }
    // Coalesce succeeds exactly when the log folds — it never hangs, and its
    // refusal, when it comes, carries a name.
    let coalesced = false;
    try {
      coalesceEvents(log);
      coalesced = true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      assert.ok(message.length > 0, `${name}: a coalesce refusal must carry a name`);
    }
    assert.equal(coalesced, completeClean, `${name}: coalesce succeeds exactly when every complete line is clean`);
  }

  // The prefix law, exact: a torn tail must not disturb the prefix; a corrupt
  // COMPLETE line refuses by name (the contract that replaces silent
  // truncation — silent mid-log loss is an unhandled state, CLAUDE §13).
  // Note the fold keys on completeness: `full` without a trailing newline
  // drops its own final line as torn, so the prefix baseline is `full + '\n'`.
  const full = `${GOOD_SET}\n{"seq":1,"t":2,"w":"human","kind":"set","payload":{"path":"box/2","fields":{"y":9}}}`;
  assert.deepEqual(foldEvents(`${full}\ngarbage`), foldEvents(`${full}\n`), 'a torn tail must not disturb the prefix');
  assert.throws(
    () => foldEvents(`garbage\n${full}`),
    (err: unknown): boolean => /line at byte|parse|invalid|expected/i.test(String(err)),
    'a complete garbage line refuses by name, never folds to the silent prefix',
  );

  const elapsed = Date.now() - started;
  assert.ok(elapsed < 5_000, `malformed corpus took ${elapsed}ms — the bound is gone`);
});

test('adversarial seam: hostile expressions refuse with spelled-out reasons, not silence', async () => {
  await initWasm();
  const cases: readonly (readonly [string, State, string, RegExp])[] = [
    ['unknown-kind', { 'expr/bad': { kind: 99 } }, 'expr/bad', /kind/],
    ['unknown-op', { 'expr/bad': { kind: 2, op: 99 } }, 'expr/bad', /operator/],
    ['missing-kind', { 'expr/bad': {} }, 'expr/bad', /kind/],
    ['dangling-ref', { 'expr/r': { kind: 1, 'target:expr/gone.value': 1 } }, 'expr/r', /missing field|no expression node|malformed ref/i],
    ['unknown-curve', { 'motion:a.x': { active: 1, start: 0, end: 10, duration: 100, at: 0, curve: 99 }, a: { x: 1 } }, 'motion:a.x', /curve/],
    ['div-by-zero', { 'expr/d': { kind: 2, op: 3 }, 'expr/d/0': { kind: 0, value: 7 }, 'expr/d/1': { kind: 0, value: 0 } }, 'expr/d', /division|zero/i],
  ];
  for (const [name, state, path, re] of cases) {
    assert.throws(() => evalAt(state, path, 0), re, `${name}: must refuse with a spelled-out reason`);
  }

  // The browser boundary: JS Numbers are exact only within ±2^53, so the seam
  // cannot express i64::MAX exactly. The exact JS bounds round-trip; an
  // unrepresentable approximation must refuse by name — never wrap or go silent.
  const max = evalAt({ 'expr/lit': { kind: 0, value: Number.MAX_SAFE_INTEGER } }, 'expr/lit', 0);
  const min = evalAt({ 'expr/lit': { kind: 0, value: Number.MIN_SAFE_INTEGER } }, 'expr/lit', 0);
  assert.equal(max, Number.MAX_SAFE_INTEGER, 'the exact upper JS bound round-trips');
  assert.equal(min, Number.MIN_SAFE_INTEGER, 'the exact lower JS bound round-trips');
  assert.throws(
    () => evalAt({ 'expr/lit': { kind: 0, value: Number('9223372036854776000') } }, 'expr/lit', 0),
    /too large|overflow/i,
    'an unrepresentable value must refuse by name, never wrap',
  );
});
