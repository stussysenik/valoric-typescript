//! ts/test-golem-route.ts — the golem routing gate (ts/golem/index.ts,
//! rung-04 task 2.1). The patient is reachable without one exact UI chip
//! string: a prompt naming a production call sheet (call-sheet intent AND a
//! production/film/shoot signal) canonicalizes to the patient's canonical
//! prompt before the model or tape call. The gate proves the routing
//! mechanically: the canonical prompt resolves a tape state whose fold carries
//! the sheet root and the call-sheet lineage, an unrelated prompt is NOT
//! rerouted (its own tape state survives), and both paths refuse by name
//! rather than crashing when the tape has no entry. Requires the wasm leg:
//! initWasm is the seam's documented precondition (binding.ts header).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, type Op } from './canvas/binding.ts';
import { propose } from './golem/index.ts';

test('golem: a production call-sheet prompt routes to the patient, not an unrelated tape', async () => {
  await initWasm();
  const op: Op = await propose('Make me a production call sheet for our film shoot', {});
  assert.equal(op.name, 'golem', 'the proposed op is a golem write');
  assert.ok(op.id.length > 0, 'the op carries a hash id');
  const fwd = op.fwd as Record<string, Record<string, number | null>>;
  assert.ok('sheet' in fwd, 'the routed tape state carries the sheet root');
  assert.ok('meta/template/call-sheet' in fwd, 'the routed tape state carries the call-sheet lineage');
});

test('golem: an unrelated prompt passes through untouched', async () => {
  await initWasm();
  const op: Op = await propose('a tutoring page with rates for three subjects and a short intro', {});
  assert.equal(op.name, 'golem');
  const fwd = op.fwd as Record<string, Record<string, number | null>>;
  assert.ok('shop' in fwd, 'the unrelated tape state survives unrerouted');
  assert.ok(!('sheet' in fwd), 'no call-sheet state leaks into an unrelated prompt');
});

test('golem: a prompt with no tape entry refuses by name, never crashes', async () => {
  await initWasm();
  await assert.rejects(
    () => propose('an unrelated prompt with no tape entry at all', {}),
    /No mock response recorded for prompt:/,
    'the tape miss refuses with the named error, not a raw throw',
  );
});
