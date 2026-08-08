//! ts/test-react-reader.ts — the react reader boundary gate (sweep-14 FINDING
//! 2/3, the canonical-digits law). The document holds i64 fields only
//! (FORMAT.md:59): a style number the boundary cannot hold exactly must refuse
//! by name, never silently round or truncate (the rung-09 law, second site).
//! The red-first class: readNumber accepted `9007199254740993` -> 9007199254740992
//! (precision loss) and pushStyle Math.trunc'd `10.5` -> 10, both with zero
//! refusals — hostile style bytes mutated into the document instead of being
//! refused at the boundary.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import type { ProjectionPlan } from './adapters/contract.ts';
import { reactImporter } from './adapters/react/index.ts';

function planOf(styleLiteral: string): ProjectionPlan {
  const src = `export default function App() { return <div style={{ ${styleLiteral} }}></div>; }`;
  return reactImporter.plan(src);
}

test('react reader: a style integer beyond Number precision refuses — it never silently rounds (canonical-digits law)', () => {
  const plan = planOf('width: 9007199254740993');
  assert.equal(plan.refusals.length, 1, 'the unrepresentable integer refuses by name');
  assert.equal(plan.refusals[0]!.construct, 'style.width', 'the refusal names the style field');
  assert.equal(plan.events.length, 1, 'the node still emits with the refused field omitted');
  assert.equal('w' in plan.events[0]!.fields, false, 'the rounded value never reaches the log — the document holds what the import proved');
});

test('react reader: a negative style integer beyond Number precision refuses the same way', () => {
  const plan = planOf('width: -9007199254740995');
  assert.equal(plan.refusals.length, 1, 'the negative unrepresentable integer refuses');
  assert.equal(plan.refusals[0]!.construct, 'style.width', 'the refusal names the style field');
  assert.equal('w' in plan.events[0]!.fields, false, 'the negative rounded value never reaches the log');
});

test('react reader: a fractional style value refuses — the document holds i64, nothing truncates', () => {
  const plan = planOf('width: 10.5');
  assert.equal(plan.refusals.length, 1, 'a fractional style value refuses by name');
  assert.equal(plan.refusals[0]!.construct, 'style.width', 'the refusal names the style field');
  assert.equal('w' in plan.events[0]!.fields, false, '10.5 is never silently truncated to 10 in the log');
});

test('react reader: representable integers still import clean', () => {
  const plan = planOf('width: 600, height: 200');
  assert.deepEqual(plan.refusals, [], 'the canonical example imports with zero refusals');
  assert.ok(plan.events.length > 0, 'the clean page writes document events');
});

test('react reader: a non-numeric style value refuses and returns — it never spins (sweep-14 P1)', () => {
  const plan = planOf('width: abc');
  assert.equal(plan.refusals.length, 1, 'the non-numeric value refuses by name');
  assert.equal(plan.refusals[0]!.construct, 'style.width', 'the refusal names the style field');
  assert.equal('w' in plan.events[0]!.fields, false, 'the unreadable value never reaches the log');
});
