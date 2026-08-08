//! apps/rung-14/test.ts — the venue-14 red-first gate (openspec/changes/
//! venues, tasks 14.1–14.7). It names venue 14, imports the venue's own
//! modules, and every round-trip clause of specs/cad/spec.md §5 maps to an
//! assertion: (1) the import lane — STEP/DWG bytes in, document events out,
//! ONE gesture (`w:"import"`), identical bytes -> identical events twice,
//! the folded state passing the grammar gate, and a construct with no
//! document node refusing `venue14_unmappable_construct` (nothing dropped,
//! nothing guessed); (2) the geometry extension — point/edge nodes are
//! ordinary document data (the rung-09 matrices extended), a node outside
//! the set refusing `venue14_geometry_kind` and a constraint the solver
//! cannot express refusing `rung09_constraint_kind` (shared law); (3) the
//! viewport is a projection — it renders the folded state through the typed
//! seam, an edit journals the same events a point-verb edit uses, and a
//! mutation that is not a document event refuses `venue14_viewport_mutation`;
//! (4) every refusal is enforced by name and byte-neutral; (5) a reload
//! replays byte-identically and boots clean (T23).
//!
//! NOT PROVEN (printed by the gate, never claimed): the viewport's visual
//! verdict (the user's, law §9), real-world STEP and DWG corpora (the
//! fixtures are the frozen first-rung subset), and the extended solver's
//! solved output (the matrices are document data; the solver run stays a
//! rung-09 law).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents, coalesceEvents } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { memoryPersistIo, saveDocument } from '../../ts/persist.ts';
import {
  POINT_NS,
  EDGE_NS,
  REFUSAL_NAMES,
  STEP_FIXTURE,
  DWG_FIXTURE,
  STEP_UNMAPPABLE_FIXTURE,
  STEP_DUPLICATE_FIXTURE,
  GEOMETRY_KIND_FIXTURE,
  CONSTRAINT_FIXTURE,
  DANGLING_FIXTURE,
} from './document.ts';
import { parseStep, parseDwg } from './import.ts';
import { Rung14Runtime } from './runtime.ts';

await initWasm();

const P1 = `${POINT_NS}/1`;
const P2 = `${POINT_NS}/2`;
const P4 = `${POINT_NS}/4`;
const E3 = `${EDGE_NS}/3`;
const E5 = `${EDGE_NS}/5`;

test('venue14 clause 1: STEP bytes in, document events out — ONE gesture, w:"import", grammar-clean', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  const refusal = await runtime.importStep(STEP_FIXTURE, 2);
  assert.equal(refusal, null, 'the clean fixture imports');
  const log = runtime.events();
  const state = runtime.read();
  assert.equal(validateState(state), null, 'the folded state passes the grammar gate');
  assert.equal(state[P1]?.['x'], 10, 'point 1 at (10,20)');
  assert.equal(state[P2]?.['x'], 210, 'point 2 at (210,20)');
  assert.equal(state[P4]?.['eq'], 2, 'EQUALS wrote the eq matrix');
  assert.equal(state[P4]?.['prop'], 2, 'PROPORTION wrote the prop matrix');
  assert.equal(state[P4]?.['min'], 0, 'LIMITS wrote the min bound');
  assert.equal(state[P4]?.['max'], 240, 'LIMITS wrote the max bound');
  assert.equal(state[E3]?.['from'], 1, 'edge 3 from point 1');
  assert.equal(state[E5]?.['to'], 4, 'edge 5 to point 4');
  const ops = coalesceEvents(log);
  assert.equal(ops.length, 1, 'the import enters as ONE gesture');
  assert.match(log, /"w":"import"/, 'the import journals through the standard import writer');
  runtime.free();
});

test('venue14 clause 1: identical bytes -> identical writes, twice (deterministic import)', () => {
  const first = parseStep(STEP_FIXTURE);
  const second = parseStep(STEP_FIXTURE);
  assert.equal(first.ok && second.ok, true, 'both parses succeed');
  assert.deepEqual(first.ok ? first.writes : [], second.ok ? second.writes : [], 'identical bytes -> identical writes, twice');
});

test('venue14 clause 1: the DWG envelope speaks the same vocabulary — same document, same fold', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  const refusal = await runtime.importDwg(DWG_FIXTURE, 2);
  assert.equal(refusal, null, 'the clean DWG fixture imports');
  const state = runtime.read();
  assert.deepEqual(state[P4], { tag: 4, x: 10, y: 120, eq: 2, prop: 2, min: 0, max: 240 }, 'the DWG fold is the STEP fold');
  runtime.free();
});

test('venue14 clause 1: a construct with no document node refuses venue14_unmappable_construct, zero bytes', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  const before = runtime.events();
  const refusal = await runtime.importStep(STEP_UNMAPPABLE_FIXTURE, 2);
  assert.ok(refusal !== null && refusal.rule === 'venue14_unmappable_construct', 'BSPLINE is not in the extended set — refused by name');
  assert.equal(runtime.events(), before, 'zero bytes');
  const dup = await runtime.importStep(STEP_DUPLICATE_FIXTURE, 2);
  assert.ok(dup !== null && dup.rule === 'venue14_unmappable_construct', 'a duplicate entity id refuses — nothing guessed');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue14 clause 1: a malformed number, trailing bytes, or surplus arguments refuse venue14_unmappable_construct — nothing dropped, nothing guessed', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  const before = runtime.events();

  const precision = await runtime.importStep('#1=POINT(9007199254740993,2);\n', 2);
  assert.ok(
    precision !== null && precision.rule === 'venue14_unmappable_construct',
    'a coordinate beyond Number precision refuses — it must not silently round (the canonical-digits law, rung-09)',
  );

  const trailing = await runtime.importStep('#1=POINT(1,2)JUNK;\n', 2);
  assert.ok(
    trailing !== null && trailing.rule === 'venue14_unmappable_construct',
    'trailing bytes after the closing paren refuse — the import never drops a byte',
  );

  const afterSemi = await runtime.importStep('#1=POINT(1,2);JUNK\n', 2);
  assert.ok(
    afterSemi !== null && afterSemi.rule === 'venue14_unmappable_construct',
    'bytes after the statement terminator refuse',
  );

  const surplus = await runtime.importStep('#1=POINT(1,2,3,4);\n', 2);
  assert.ok(
    surplus !== null && surplus.rule === 'venue14_unmappable_construct',
    'a surplus argument refuses — the extended set is closed',
  );

  const dwgPrecision = await runtime.importDwg('POINT 1 9007199254740993 2\n', 2);
  assert.ok(
    dwgPrecision !== null && dwgPrecision.rule === 'venue14_unmappable_construct',
    'the DWG envelope speaks the same law',
  );

  const dwgSurplus = await runtime.importDwg('POINT 1 10 20 30 40\n', 2);
  assert.ok(
    dwgSurplus !== null && dwgSurplus.rule === 'venue14_unmappable_construct',
    'a surplus DWG argument refuses',
  );

  assert.equal(runtime.events(), before, 'zero bytes across every refusal');
  runtime.free();
});

test('venue14 clause 2: a geometry node outside the extended set refuses venue14_geometry_kind', async () => {
  const result = parseDwg(GEOMETRY_KIND_FIXTURE);
  assert.equal(result.ok, false, 'a MESH record has no node in the DWG vocabulary — refused at the parse seam');
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  await runtime.importStep(STEP_FIXTURE, 2);
  const raw = await runtime.journalRaw('rung14/geometry/mesh/1', { tag: 2 }, 2);
  assert.ok(raw !== null && raw.rule === 'venue14_geometry_kind', 'a node under the venue outside point/edge refuses by name');
  runtime.free();
});

test('venue14 clause 2: a constraint the solver cannot express refuses rung09_constraint_kind (shared law)', async () => {
  const parse = parseDwg(CONSTRAINT_FIXTURE);
  assert.equal(parse.ok, false, 'a TENSION record has no document node — refused at the parse seam');
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  await runtime.importStep(STEP_FIXTURE, 2);
  const before = runtime.events();
  const field = await runtime.journalRaw(P1, { tension: 5 }, 2);
  assert.ok(field !== null && field.rule === 'rung09_constraint_kind', 'a field the solver cannot express refuses by name (shared law)');
  assert.equal(runtime.events(), before, 'zero bytes');
  const dangling = await runtime.importDwg(DANGLING_FIXTURE, 2);
  assert.ok(dangling !== null && dangling.rule === 'rung09_constraint_kind', 'an edge to a missing point is a dangling reference — refused');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue14 clause 3: the viewport is a projection of the folded state (venue14_second_model by construction)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  await runtime.importStep(STEP_FIXTURE, 2);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'read() IS the fold of the standard log');
  const viewport = runtime.viewport();
  assert.deepEqual(viewport.points.map((p) => p.id), [1, 2, 4], 'points projected, sorted by id');
  assert.deepEqual(viewport.edges.map((e) => e.id), [3, 5], 'edges projected, sorted by id');
  assert.ok(viewport.constraints.length >= 3, 'the matrix reads are projected');
  assert.deepEqual(runtime.viewport(), viewport, 'the projection is deterministic');
  runtime.free();
});

test('venue14 clause 3: a viewport edit journals the same events a point-verb edit uses', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  await runtime.importStep(STEP_FIXTURE, 2);
  const refusal = await runtime.movePoint(1, 30, 40, 2);
  assert.equal(refusal, null, 'the move journals');
  assert.equal(runtime.read()[P1]?.['x'], 30, 'the point moved');
  assert.match(runtime.events(), /"w":"human"/, 'the edit journals through the standard human writer');
  assert.match(runtime.events(), /"kind":"set"/, 'the standard set verb');
  const undone = await runtime.undo(3);
  assert.equal(undone, null, 'the edit is undoable');
  assert.equal(runtime.read()[P1]?.['x'], 10, 'undo restores the pre-edit state');
  runtime.free();
});

test('venue14 clause 3: a mutation that is not a document event refuses venue14_viewport_mutation', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  await runtime.importStep(STEP_FIXTURE, 2);
  const before = runtime.events();
  const ghost = await runtime.movePoint(99, 0, 0, 2);
  assert.ok(ghost !== null && ghost.rule === 'venue14_viewport_mutation', 'moving a point that is not in the document refuses by name');
  const raw = await runtime.journalRaw('outside/1', { x: 1 }, 2);
  assert.ok(raw !== null && raw.rule === 'venue14_viewport_mutation', 'a write outside the venue document refuses by name');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('venue14 clause 4: a reload replays byte-identically and boots clean (T23)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  await runtime.importStep(STEP_FIXTURE, 2);
  await runtime.movePoint(1, 30, 40, 2);
  const logAfterEdits = runtime.events();
  await saveDocument(io, logAfterEdits);
  runtime.free();

  const second = await Rung14Runtime.boot(io, () => 3);
  assert.equal(second.refusal, null, 'reload boots clean');
  assert.equal(second.runtime.events(), logAfterEdits, 'the reloaded log is byte-identical');
  assert.deepEqual(second.runtime.read(), foldEvents(logAfterEdits), 'the reloaded fold equals the published state');
  second.runtime.free();
});

test('venue14 clause 4: a corrupt complete line refuses by name and never kills the boot (T23)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung14Runtime.boot(io, () => 2);
  await runtime.importStep(STEP_FIXTURE, 2);
  const corrupt = memoryPersistIo();
  await corrupt.write(runtime.events() + '\n{"kind":"bogus","w":"human","t":9,"seq":99,"payload":{"path":"x","fields":{}}}\n');
  runtime.free();

  const booted = await Rung14Runtime.boot(corrupt, () => 3);
  assert.ok(booted.refusal !== null, 'the corrupt complete line refuses by name');
  assert.equal(booted.refusal!.rule, 'corrupt_log_line', `the rule is the stable FORMAT §1 name, got: ${booted.refusal!.rule}`);
  assert.deepEqual(booted.runtime.read(), {}, 'the runtime boots on an empty log — the corrupt document is never folded (T23)');
  const importRefusal = await booted.runtime.importStep(STEP_FIXTURE, 3);
  assert.equal(importRefusal, null, 'the runtime still imports — the boot survived (T23)');
  booted.runtime.free();
});

test('venue14: NOT PROVEN lines are printed, never claimed', () => {
  const lines = [
    'NOT PROVEN: the viewport visual verdict — the user\'s (law §9)',
    'NOT PROVEN: real-world STEP and DWG corpora — the fixtures are the frozen first-rung subset',
    'NOT PROVEN: the extended solver\'s solved output — the matrices are document data; the solver run stays a rung-09 law',
  ];
  for (const line of lines) {
    console.log(`venue 14: ${line}`);
  }
  assert.equal(REFUSAL_NAMES.length, 5, 'the five refusals are named');
  assert.ok(REFUSAL_NAMES.includes('venue14_unmappable_construct'), 'the import refusal is named');
});
