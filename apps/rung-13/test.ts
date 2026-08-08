//! apps/rung-13/test.ts — the venue-13 red-first gate (openspec/changes/
//! venues, tasks 13.1–13.7). It names venue 13, imports the venue's own
//! modules, and every round-trip clause of specs/apple/spec.md §4 maps to an
//! assertion: (1) the intent declaration folds to a grammar-valid state as
//! ONE gesture; (2) the emitted intent surface is deterministic (twice,
//! byte-identical) and a projection of the folded state — arguments named
//! by document path, values drawn from the fold; (3) an agent act through
//! the intent journals ONE gesture (`mark_open`..`mark_close`, `w:"golem"`)
//! and fold(events) equals the declared result; (4) the act is undoable
//! across the DAG — undo restores the pre-act state and the journaled undo
//! survives a reload; (5) each refusal is enforced by name and byte-neutral
//! (venue13_intent_not_document_data, venue13_unknown_action,
//! venue13_intent_arg_not_path, venue13_act_out_of_scope,
//! venue13_second_model by construction, unregistered_source); (6) a reload
//! replays byte-identically and boots clean (T23).
//!
//! NOT PROVEN (printed by the gate, never claimed): the per-device intent
//! surface on a device bound to the relay (the log is shared, the surface
//! is local — venues open question 1, draft 0.8), the host page's visual
//! verdict (law §9), and any real OS intent invocation — the metadata is
//! emitted and journaled mechanically; Apple's runtime is not consulted,
//! and no Swift tooling is written from this repo (T1; T24 extended).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, LogEngine, foldEvents, coalesceEvents } from '../../ts/canvas/binding.ts';
import { validateState, type State } from '../../ts/index.ts';
import { memoryPersistIo, saveDocument, type PersistIo } from '../../ts/persist.ts';
import {
  ROOT,
  INTENT_NS,
  ACTION_NS,
  TARGETS,
  REFUSAL_NAMES,
  buildIntentDocument,
  buildUnknownActionDocument,
  buildBadArgDocument,
  buildBadTargetDocument,
  buildOutOfScopeDocument,
} from './document.ts';
import { emitIntentSurface, gateIntentDocument } from './surface.ts';
import { Rung13Runtime } from './runtime.ts';

await initWasm();

const FILL_INTENT = `${INTENT_NS}/boost`;
const SLIDE_INTENT = `${INTENT_NS}/slide`;
const SHAPE_1 = `${ROOT}/shape/1`;

function buildVenue(): { readonly log: string; readonly state: State } {
  const engine = new LogEngine();
  buildIntentDocument(engine, 1);
  const log = engine.events();
  engine.free();
  return { log, state: foldEvents(log) };
}

async function bootSeeded(doc: string, now: () => number = () => 2): Promise<Rung13Runtime> {
  const io = memoryPersistIo();
  await saveDocument(io, doc);
  const { runtime, refusal } = await Rung13Runtime.boot(io, now);
  assert.equal(refusal, null, 'the seeded document boots clean');
  return runtime;
}

test('venue13 clause 1: the intent declaration folds grammar-valid as ONE gesture', () => {
  const { log, state } = buildVenue();
  assert.equal(validateState(state), null, 'the folded venue passes the grammar gate');
  assert.equal(state[ROOT]?.['tag'], 1, 'one root rung13');
  assert.ok(state[FILL_INTENT] !== undefined && state[SLIDE_INTENT] !== undefined, 'two intent declarations');
  assert.ok(state[`${ACTION_NS}/fill`] !== undefined, 'the fill action is declared in the document');
  assert.ok(state[`${FILL_INTENT}/arg/1/${SHAPE_1}`] !== undefined, 'the argument node is document data');
  assert.ok(state[`${FILL_INTENT}/edit/${SHAPE_1}`] !== undefined, 'the result-edit node is document data');
  assert.equal(gateIntentDocument(state), null, 'the venue document passes its own gate');
  const ops = coalesceEvents(log);
  assert.equal(ops.length, 1, 'the venue document enters as ONE gesture');
});

test('venue13 clause 2: the emitted intent surface is deterministic and a projection of the folded state', () => {
  const { state } = buildVenue();
  const first = emitIntentSurface(state);
  const second = emitIntentSurface(state);
  assert.equal(JSON.stringify(first), JSON.stringify(second), 'identical state -> identical bytes, twice');
  assert.equal(first.venue, ROOT, 'the surface names the venue');
  assert.deepEqual(first.registered_targets, [...TARGETS], 'the registered targets are the closed set');
  const boost = first.intents.find((i) => i.slug === 'boost');
  assert.ok(boost !== undefined, 'the boost intent emits');
  assert.equal(boost.action, 'fill', 'the action name resolves from the declared set');
  assert.equal(boost.target, 'apple_intents', 'the target is the registered surface');
  assert.deepEqual(boost.args.map((a) => a.path), [SHAPE_1], 'arguments are named by document path');
  assert.equal(boost.args[0]!.name, 'x', 'the drawn field is named');
  assert.equal(boost.args[0]!.value, 40, 'the argument value is drawn from the folded state');
  assert.deepEqual(boost.result, [{ path: SHAPE_1, edits: { fill: 2 } }], 'the declared result is spelled as document edits');
  assert.deepEqual(second.intents, first.intents, 'the projection is byte-identical');
});

test('venue13: the runtime holds no second model (venue13_second_model by construction)', async () => {
  const runtime = await bootSeeded(buildVenue().log);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'read() IS the fold of the standard log');
  const before = runtime.surface();
  assert.equal(before.ok, true, 'the surface is a projection of the fold');
  await runtime.act('boost', 3);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'still no second model after the act');
  runtime.free();
});

test('venue13 clause 3: an agent act journals ONE gesture; fold(events) equals the declared result', async () => {
  const runtime = await bootSeeded(buildVenue().log);
  const before = runtime.read()[SHAPE_1];
  const refusal = await runtime.act('boost', 3);
  assert.equal(refusal, null, 'the act journals');
  assert.equal(runtime.read()[SHAPE_1]?.['fill'], 2, 'fold(events) equals the declared result — fill');
  assert.deepEqual(runtime.read()[SHAPE_1]?.['x'], before?.['x'], 'the untouched fields stay');
  const ops = coalesceEvents(runtime.events());
  assert.equal(ops.length, 2, 'the venue gesture + ONE act gesture');
  assert.match(runtime.events(), /"w":"golem"/, 'the act journals through the standard agent writer');
  assert.match(runtime.events(), /"kind":"set"/, 'the standard set verb');
  assert.deepEqual(foldEvents(runtime.events()), runtime.read(), 'replay reproduces the folded state the surface serves');
  runtime.free();
});

test('venue13 clause 4: the act is undoable across the DAG; undo restores the pre-act state and survives reload', async () => {
  const runtime = await bootSeeded(buildVenue().log);
  const before = runtime.read()[SHAPE_1];
  await runtime.act('boost', 3);
  assert.equal(runtime.read()[SHAPE_1]?.['fill'], 2, 'the act moved the shape');
  const undone = await runtime.undo(4);
  assert.equal(undone, null, 'the act is undoable');
  assert.deepEqual(runtime.read()[SHAPE_1], before, 'undo restores the pre-act state');
  const logAfterUndo = runtime.events();
  const second = await bootSeeded(logAfterUndo, () => 5);
  assert.deepEqual(second.read()[SHAPE_1], before, 'the journaled undo survives a reload (the removal law)');
  second.free();
  runtime.free();
});

test('venue13 clause 5: an intent that is not a document node refuses venue13_intent_not_document_data, byte-neutral', async () => {
  const log = buildVenue().log + '\n{"kind":"set","w":"human","t":2,"seq":99,"payload":{"path":"rung13/intent/boost/stray","fields":{"x":1}}}\n';
  const runtime = await bootSeeded(log);
  const before = runtime.events();
  const gate = gateIntentDocument(runtime.read());
  assert.ok(gate !== null && gate.rule === 'venue13_intent_not_document_data', 'a stray node under an intent refuses by name');
  const actRefusal = await runtime.act('boost', 3);
  assert.ok(actRefusal !== null && actRefusal.rule === 'venue13_intent_not_document_data', 'the act refuses by the same name');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue13 clause 5: an unknown action refuses venue13_unknown_action, byte-neutral', async () => {
  const runtime = await bootSeeded(buildUnknownActionDocument());
  const before = runtime.events();
  const refusal = await runtime.act('bogus', 3);
  assert.ok(refusal !== null && refusal.rule === 'venue13_unknown_action', 'an action outside the declared set refuses by name');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue13 clause 5: an argument that is not a document path refuses venue13_intent_arg_not_path, byte-neutral', async () => {
  const runtime = await bootSeeded(buildBadArgDocument());
  const before = runtime.events();
  const refusal = await runtime.act('fill', 3);
  assert.ok(refusal !== null && refusal.rule === 'venue13_intent_arg_not_path', 'an argument naming no document node refuses by name');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue13 clause 5: an unregistered target refuses unregistered_source (registry law)', async () => {
  const runtime = await bootSeeded(buildBadTargetDocument());
  const before = runtime.events();
  const refusal = await runtime.act('fill', 3);
  assert.ok(refusal !== null && refusal.rule === 'unregistered_source', 'a target outside the registered set refuses by name');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue13 clause 5: an act editing outside the declared edits refuses venue13_act_out_of_scope, byte-neutral', async () => {
  const runtime = await bootSeeded(buildOutOfScopeDocument());
  const before = runtime.events();
  const refusal = await runtime.act('fill', 3);
  assert.ok(refusal !== null && refusal.rule === 'venue13_act_out_of_scope', 'an edit targeting outside the venue refuses by name');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue13 clause 6: a reload replays byte-identically and boots clean (T23)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung13Runtime.boot(io, () => 2);
  assert.equal(runtime.read()[ROOT]?.['tag'], 1, 'a blank store seeds the venue');
  await runtime.act('boost', 3);
  const logAfterAct = runtime.events();
  await saveDocument(io, logAfterAct);
  runtime.free();

  const second = await Rung13Runtime.boot(io, () => 3);
  assert.equal(second.refusal, null, 'reload boots clean');
  assert.equal(second.runtime.events(), logAfterAct, 'the reloaded log is byte-identical');
  assert.deepEqual(second.runtime.read(), foldEvents(logAfterAct), 'the reloaded fold equals the published state');
  second.runtime.free();
});

test('venue13: a corrupt complete line refuses by name and never kills the boot (T23)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung13Runtime.boot(io, () => 2);
  const corrupt = memoryPersistIo();
  await corrupt.write(runtime.events() + '\n{"kind":"bogus","w":"human","t":9,"seq":99,"payload":{"path":"x","fields":{}}}\n');
  runtime.free();

  const booted = await Rung13Runtime.boot(corrupt, () => 3);
  assert.ok(booted.refusal !== null, 'the corrupt complete line refuses by name');
  assert.equal(booted.refusal!.rule, 'corrupt_log_line', `the rule is the stable FORMAT §1 name, got: ${booted.refusal!.rule}`);
  assert.deepEqual(booted.runtime.read(), {}, 'the runtime boots on an empty log — the corrupt document is never folded (T23)');
  const actRefusal = await booted.runtime.act('boost', 3);
  assert.ok(actRefusal !== null && actRefusal.rule === 'venue13_intent_not_document_data', 'the runtime still answers acts by name — the boot survived (T23)');
  booted.runtime.free();
});

test('venue13: a rejecting store at first boot is named persist_failed — the seed stays in memory, the next act retries (sweep-13 FINDING 1)', async () => {
  let writes = 0;
  const inner = memoryPersistIo();
  const flaky: PersistIo = {
    read: async () => inner.read(),
    write: async (contents) => {
      writes++;
      if (writes === 1) throw new Error('quota at boot');
      await inner.write(contents);
    },
  };
  const { runtime, refusal } = await Rung13Runtime.boot(flaky, () => 2);
  assert.equal(refusal, null, 'the boot survives the seed rejection');
  assert.equal(writes, 1, 'the boot seed attempted the write');
  assert.deepEqual(runtime.persistRefusal(), { rule: 'persist_failed', path: ROOT }, 'the seed rejection is named persist_failed');
  const seeded = runtime.events();
  assert.notEqual(seeded, '', 'the seeded log is authoritative in memory');
  assert.equal(await inner.read(), '', 'the store keeps its blank snapshot');

  const actRefusal = await runtime.act('boost', 3);
  assert.equal(actRefusal, null, 'the next act journals');
  assert.equal(writes, 2, 'the act attempted the write');
  assert.equal(runtime.persistRefusal(), null, 'the successful write clears the refusal');
  assert.equal(await inner.read(), runtime.events(), 'the store now holds the settled log');
  runtime.free();
});

test('venue13: NOT PROVEN lines are printed, never claimed', () => {
  const lines = [
    'NOT PROVEN: the per-device intent surface on a relay-bound device — the log is shared, the surface is local (venues open question 1, draft 0.8)',
    'NOT PROVEN: the host page visual verdict — the user\'s (law §9)',
    'NOT PROVEN: a real OS intent invocation — the metadata is data the OS speaks, no OS ran it here',
  ];
  for (const line of lines) {
    console.log(`venue 13: ${line}`);
  }
  assert.equal(REFUSAL_NAMES.length, 6, 'the six refusals are named');
  assert.ok(REFUSAL_NAMES.includes('unregistered_source'), 'the registry law is named among them');
});
