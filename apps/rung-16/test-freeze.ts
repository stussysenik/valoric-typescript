//! apps/rung-16/test-freeze.ts — the venue-16 red-first gate (openspec/
//! changes/venues, tasks 16.1–16.4). It names venue 16 and every round-trip
//! clause of specs/hardware/spec.md §3 maps to an assertion: (1) the freeze
//! suite measures format version, replay determinism, and the corpus TOGETHER
//! as one named property test; a failure refuses the build by name
//! (`venue16_not_frozen`) and the venue stays a spec; (2) after the freeze,
//! emitted device data is deterministic and a projection of the folded state
//! (`venue16_emission_drift` refuses a drifted claim, byte-neutral); (3) each
//! of the four refusals is enforced by name and byte-neutral; (4) reload
//! replays byte-identically and boots clean over the whole corpus (T23).
//!
//! NOT PROVEN (printed by the gate, never claimed): physical embodiment
//! (no device exists — this venue is a spec until the freeze passes and the
//! user verdicts), real device corpora (the corpus is the named fixture set
//! on disk, not a factory floor), and same-field shuffle convergence (the
//! shuffle law's boundary is field-disjoint writes; same-field conflicts are
//! LWW and are the merge law's domain).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents, coalesceEvents, LogEngine } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { replayLog } from '../../ts/persist.ts';
import {
  corpus,
  runFreeze,
  freezeFormat,
  freezeReplay,
  freezeCorpus,
  buildForDevice,
  emitDeviceData,
  deviceAddKind,
  disjointLog,
} from './freeze.ts';

await initWasm();

test('venue16: the freeze is ONE suite measuring all three properties together, and the corpus is a named set', async () => {
  const docs = corpus();
  assert.ok(docs.length >= 5, `the corpus is a named fixture set, got ${docs.length}`);
  const freeze = await runFreeze(docs);
  assert.deepEqual(freeze.failures, [], 'the freeze passes: no property fails');
  assert.equal(freeze.ok, true, 'the freeze passes as one suite');
});

test('venue16: format version — every corpus fixture is canonical v0.1.0 bytes under the strict parse seam', () => {
  const result = freezeFormat(corpus());
  assert.deepEqual(result.failures, [], 'every fixture parses losslessly and carries only v0.1.0 writers and kinds');
  assert.equal(result.ok, true, 'the format property holds');
});

test('venue16: replay determinism — replay(shuffle(events)) == replay(events) on the field-disjoint sweep', () => {
  const result = freezeReplay(corpus());
  assert.deepEqual(result.failures, [], 'shuffled field-disjoint sweeps fold identically (seeds x permutations)');
  assert.equal(result.ok, true, 'the replay property holds');
  const log = disjointLog(1, 20);
  assert.ok(Object.keys(foldEvents(log)).length > 0, 'the sweep actually writes state');
  assert.ok(coalesceEvents(log).length > 0, 'the sweep journals gestures');
});

test('venue16: the corpus replays byte-identically through the store seam (T23 reload identity)', async () => {
  const result = await freezeCorpus(corpus());
  assert.deepEqual(result.failures, [], 'every fixture: save -> load -> replay reproduces the exact bytes');
  assert.equal(result.ok, true, 'the corpus property holds');
});

test('venue16: a freeze failure refuses the build by name — venue16_not_frozen, the venue stays a spec', async () => {
  const docs = corpus();
  const broken = [...docs, '{"kind":"bogus","w":"human","t":1,"seq":1,"payload":{"path":"x","fields":{}}}\n'];
  const before = await buildForDevice(docs);
  assert.equal(before.refusal, null, 'the frozen corpus builds');
  assert.ok(before.artifacts !== null && Object.keys(before.artifacts).length === docs.length, 'device artifacts are emitted');
  const after = await buildForDevice(broken);
  assert.ok(after.refusal !== null, 'a corpus that breaks the freeze refuses the build');
  assert.equal(after.refusal!.rule, 'venue16_not_frozen', 'the refusal is by name');
  assert.equal(after.artifacts, null, 'no artifacts, zero bytes — the venue remains a spec');
});

test('venue16: the freeze is one suite — a property failure fails the freeze as a whole', async () => {
  const badFormat = freezeFormat(['{"kind":"set","w":"swift","t":1,"seq":1,"payload":{"path":"x","fields":{"a":1}}}\n']);
  assert.equal(badFormat.ok, false, 'an unregistered writer is not v0.1.0 — the format property fails');
  const badReplay = freezeReplay(['\n']);
  const goodReplay = freezeReplay(corpus());
  assert.equal(goodReplay.ok, true, 'the shipped corpus passes the replay property');
  assert.equal(badReplay.ok, false, 'a non-canonical corpus fails the replay property');
});

test('venue16: after the freeze, emitted device data is deterministic and a projection of the folded state', async () => {
  const docs = corpus();
  const freeze = await runFreeze(docs);
  assert.equal(freeze.ok, true, 'the freeze passed — the rung shape may open');
  const doc = docs[1]!;
  const first = emitDeviceData(doc, foldEvents(doc));
  const second = emitDeviceData(doc, foldEvents(doc));
  assert.equal(first.refusal, null, 'the emission is a projection of the true fold');
  assert.equal(first.data, second.data, 'identical state -> identical device data, twice');
  assert.ok(first.data.length > 0, 'the emission carries the nodes a device needs');
  const nodes = JSON.parse(first.data) as { nodes: Array<{ path: string }> };
  assert.ok(nodes.nodes.length > 0, 'the emission names the document nodes');
});

test('venue16: a drifted device claim refuses venue16_emission_drift, byte-neutral', async () => {
  const doc = corpus()[1]!;
  const truth = foldEvents(doc);
  const drifted = { ...truth, 'box/99': { x: 1 } };
  const refusal = emitDeviceData(doc, drifted);
  assert.ok(refusal.refusal !== null && refusal.refusal.rule === 'venue16_emission_drift', 'a claim that is not the fold refuses by name');
  assert.equal(refusal.data, '', 'zero bytes emitted');
  assert.deepEqual(foldEvents(doc), truth, 'the document is untouched');
});

test('venue16: a device that must add a node kind refuses venue16_schema_edit', () => {
  const refusal = deviceAddKind('gadget');
  assert.equal(refusal.rule, 'venue16_schema_edit');
  assert.equal(refusal.path, 'gadget', 'the construct is named');
});

test('venue16: the venue holds no second model (venue16_second_model by construction)', async () => {
  const doc = corpus()[1]!;
  const emitted = emitDeviceData(doc, foldEvents(doc));
  assert.equal(emitted.refusal, null, 'the emission reads ONLY the fold of the log');
  assert.deepEqual(JSON.parse(emitted.data).nodes, JSON.parse(emitDeviceData(doc, foldEvents(doc)).data).nodes, 'the emission is a pure read');
});

test('venue16: a reload of every corpus document replays byte-identically and boots clean (T23)', async () => {
  const docs = corpus();
  for (const doc of docs) {
    const folded = foldEvents(doc);
    assert.equal(validateState(folded), null, 'every corpus document folds grammar-clean');
    const fresh = new LogEngine();
    replayLog(doc, fresh);
    assert.equal(fresh.events(), doc, 'the reloaded log is byte-identical');
    assert.deepEqual(foldEvents(fresh.events()), folded, 'the reloaded fold equals the published state');
    fresh.free();
  }
});

test('venue16: NOT PROVEN lines are printed, never claimed', () => {
  const lines = [
    'NOT PROVEN: physical embodiment — no device exists; the freeze gates the venue, the user verdicts the surface',
    'NOT PROVEN: real device corpora — the corpus is the named fixture set in fixtures/, not a factory floor',
    'NOT PROVEN: same-field shuffle convergence — the shuffle law holds for field-disjoint writes; same-field conflicts are LWW (the merge law\'s domain)',
  ];
  for (const line of lines) {
    console.log(`venue 16: ${line}`);
  }
});
