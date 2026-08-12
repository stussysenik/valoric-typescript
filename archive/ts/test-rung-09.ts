//! ts/test-rung-09.ts — the rung-09 gate (openspec/changes/rung-09, the
//! proposal's red-first gate). The falsifiable claim: a document declares
//! constraints over its boxes — the closed set `equal` (`eq`), `proportional`
//! (`prop`), `min`/`max` — as ordinary integer fields; every projection
//! solves the same layout deterministically (same document + same projection
//! width = same solved geometry, every time, i64 only); a constraint outside
//! the closed set, or a system with no solution, is refused by name with
//! zero bytes; the log carries constraint events only — solved geometry is
//! derived, never stored (T30); a refused replay never kills the boot (T23);
//! and the emitted app's CSS is a projection of the solve, never a second
//! layout definition.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents, LogEngine } from './canvas/binding.ts';
import { validateState, RefusalError } from './index.ts';
import { memoryPersistIo, replayLog, saveDocument, loadDocument } from './persist.ts';
import { solveLayout, RUNG09 } from './layout/solver.ts';
import { emitSolvedReactFiles } from '../apps/rung-09/emit.ts';
import {
  WIDTHS,
  buildFormDocument,
  buildKindDoc,
  buildUnsolvableDoc,
  buildOrphanDoc,
  buildChainDoc,
  buildGeometryDoc,
  buildPhysicsDoc,
  buildZeroShareDoc,
} from '../apps/rung-09/document.ts';

function logOf(build: (engine: LogEngine, t: number) => void): string {
  const engine = new LogEngine();
  build(engine, 1);
  const log = engine.events();
  engine.free();
  return log;
}

/** The solved width of one box, or the projection's marker when absent. */
function boxW(r: ReturnType<typeof solveLayout>, path: string): number {
  if (r.kind !== 'ok') return -1;
  const box = r.boxes.find((b) => b.path === path);
  return box === undefined ? -1 : box.w;
}

test('rung09: the constraint document folds grammar-valid; the closed set is pinned', async () => {
  await initWasm();
  const log = logOf(buildFormDocument);
  const state = foldEvents(log);
  assert.equal(validateState(state), null, 'the folded document passes the core grammar gate');
  assert.equal(state[RUNG09]!['tag'], 1, 'the root exists');
  for (let i = 1; i <= 6; i++) {
    assert.ok(state[`${RUNG09}/box/${i}`] !== undefined, `box ${i} exists`);
  }
  assert.equal(state[`${RUNG09}/box/4`]!['eq'], 3, 'an equal is an ordinary integer field');
  assert.equal(state[`${RUNG09}/box/2`]!['prop'], 2, 'a proportional share is an ordinary integer field');
});

test('rung09: the solve is deterministic — same document, same width, same bytes', async () => {
  await initWasm();
  const state = foldEvents(logOf(buildFormDocument));
  const first = JSON.stringify(solveLayout(state, WIDTHS.desktop));
  const second = JSON.stringify(solveLayout(state, WIDTHS.desktop));
  assert.equal(first, second, 'two solves at one width are byte-identical');
  const result = solveLayout(state, WIDTHS.desktop);
  assert.equal(result.kind, 'ok', 'the form document solves at desktop width');
  if (result.kind !== 'ok') return;
  const w = (index: number) => result.boxes.find((b) => b.path === `${RUNG09}/box/${index}`)!.w;
  const y = (index: number) => result.boxes.find((b) => b.path === `${RUNG09}/box/${index}`)!.y;
  assert.equal(w(1), WIDTHS.desktop, 'a box with no source fills the projection');
  assert.equal(w(2), 960, 'the 2:1 proportional pair splits the projection by share');
  assert.equal(w(3), 480, 'the proportional pair\x27s smaller share');
  assert.equal(w(4), 480, 'an equal resolves to its target\x27s solved width');
  assert.equal(w(5), 240, 'a fill clamped by max resolves to the bound');
  assert.equal(w(6), 200, 'a fixed width stays fixed');
  assert.equal(y(2), 64, 'the box law stacks rows by height (h 64 then 48s)');
  assert.equal(y(6), 256, 'the running-sum law is exact');
});

test('rung09: phone/tablet/desktop solve to different geometry from one document (T14)', async () => {
  await initWasm();
  const state = foldEvents(logOf(buildFormDocument));
  const phone = solveLayout(state, WIDTHS.phone);
  const tablet = solveLayout(state, WIDTHS.tablet);
  const desktop = solveLayout(state, WIDTHS.desktop);
  assert.equal(phone.kind, 'ok', 'the phone projection solves');
  assert.equal(tablet.kind, 'ok', 'the tablet projection solves');
  assert.equal(desktop.kind, 'ok', 'the desktop projection solves');
  if (phone.kind !== 'ok' || tablet.kind !== 'ok' || desktop.kind !== 'ok') return;
  assert.equal(boxW(phone, `${RUNG09}/box/2`), Math.floor((WIDTHS.phone * 2) / 3), 'the phone share is the exact integer solve');
  assert.notEqual(boxW(phone, `${RUNG09}/box/2`), boxW(tablet, `${RUNG09}/box/2`), 'phone and tablet differ');
  assert.notEqual(boxW(tablet, `${RUNG09}/box/2`), boxW(desktop, `${RUNG09}/box/2`), 'tablet and desktop differ');
  assert.equal(boxW(phone, `${RUNG09}/box/6`), 200, 'a fixed width is projection-independent');
  assert.equal(boxW(desktop, `${RUNG09}/box/6`), 200, 'a fixed width stays 200 at every size');
});

test('rung09: a kind outside the closed set is refused by name, byte-neutral', async () => {
  await initWasm();
  const log = logOf(buildKindDoc);
  const state = foldEvents(log);
  assert.equal(validateState(state), null, 'the core grammar still passes — spring is an ordinary field to it');
  const result = solveLayout(state, WIDTHS.desktop);
  assert.equal(result.kind, 'refusal', 'the rung gate refuses the projection');
  if (result.kind !== 'refusal') return;
  assert.equal(result.refusal.rule, 'rung09_constraint_kind', 'a spring is refused by name');
  assert.equal(foldEvents(log)[`${RUNG09}/box/1`]!['spring'], 1, 'the refusal is a pure read — the log keeps its bytes');
  assert.equal(JSON.stringify(foldEvents(log)), JSON.stringify(state), 'the document still replays byte-identically');
});

test('rung09: an unsolvable system is refused by name; the document still replays', async () => {
  await initWasm();
  const log = logOf(buildUnsolvableDoc);
  const state = foldEvents(log);
  assert.equal(validateState(state), null, 'the document is core-valid — the refusal is the projection\x27s, not the grammar\x27s');
  const result = solveLayout(state, WIDTHS.desktop);
  assert.equal(result.kind, 'refusal', 'equal width with a min against a max sibling has no solution');
  if (result.kind !== 'refusal') return;
  assert.equal(result.refusal.rule, 'rung09_layout_unsolvable', 'the refusal names the construct');
  assert.equal(JSON.stringify(foldEvents(log)), JSON.stringify(state), 'the refused document still replays byte-identically');
});

test('rung09: the log carries constraint events and no derived geometry (T30)', async () => {
  await initWasm();
  const log = logOf(buildFormDocument);
  for (const line of log.trimEnd().split('\n')) {
    const event = JSON.parse(line);
    if (event.kind !== 'set') continue;
    const path: string = event.payload.path;
    if (!/^rung09\/box\/[2-5]$/.test(path)) continue;
    for (const key of ['x', 'y', 'w', 'h']) {
      assert.equal(Object.prototype.hasOwnProperty.call(event.payload.fields, key), false, `${path} journals no solved ${key}`);
    }
  }
});

test('rung09: reload replays byte-identically and boots clean (T23)', async () => {
  await initWasm();
  const io = memoryPersistIo();
  const log = logOf(buildFormDocument);
  await saveDocument(io, log);
  const reloaded = await loadDocument(io);
  assert.equal(reloaded, log, 'the store returns the canonical bytes, byte-identically');
  const engine = new LogEngine();
  replayLog(reloaded, engine);
  assert.deepEqual(foldEvents(engine.events()), foldEvents(log), 'the reopened fold equals the shipped state');
  assert.equal(validateState(foldEvents(engine.events())), null, 'the reopened state is grammar-valid');
  const again = solveLayout(foldEvents(engine.events()), WIDTHS.desktop);
  assert.equal(again.kind, 'ok', 'the reopened document solves identically');
  engine.free();
});

test('rung09: the emit is deterministic and the CSS is derived from the solve', async () => {
  await initWasm();
  const state = foldEvents(logOf(buildFormDocument));
  const first = emitSolvedReactFiles(state, RUNG09, WIDTHS.desktop);
  const second = emitSolvedReactFiles(state, RUNG09, WIDTHS.desktop);
  assert.equal(JSON.stringify(first), JSON.stringify(second), 'identical state emits identical bytes');
  const box4 = first.find((f) => f.path === 'rung09/box/4.jsx');
  assert.ok(box4 !== undefined, 'every box emits its file');
  assert.ok(box4!.body.includes('width: 480'), 'the emitted width is the SOLVED width (box 4 has no w in the document)');
  assert.ok(box4!.body.includes('data-path="rung09/box/4"'), 'the emitted box carries its document identity');
  assert.ok(!box4!.body.includes('eq'), 'no constraint field reaches the emitted body — the CSS is the solve\x27s projection');
  const box6 = first.find((f) => f.path === 'rung09/box/6.jsx');
  assert.ok(box6 !== undefined && box6.body.includes('width: 200'), 'a fixed box emits its fixed width');
  assert.throws(
    () => emitSolvedReactFiles(foldEvents(logOf(buildKindDoc)), RUNG09, WIDTHS.desktop),
    (err: unknown) => err instanceof RefusalError && err.refusal.rule === 'rung09_constraint_kind',
    'an unsolvable emit refuses by name, it never guesses',
  );
});

test('rung09: physics, under-determined, orphan, on-constraint, solved-geometry, and bound refusals are named', async () => {
  await initWasm();
  const physics = solveLayout(foldEvents(logOf(buildPhysicsDoc)), WIDTHS.desktop);
  assert.equal(physics.kind === 'refusal' && physics.refusal.rule, 'rung09_physics', 'an animated constraint is refused');
  const zeroShare = solveLayout(foldEvents(logOf(buildZeroShareDoc)), WIDTHS.desktop);
  assert.equal(zeroShare.kind === 'refusal' && zeroShare.refusal.rule, 'rung09_underdetermined', 'a non-positive share has no named default');
  const badSize = solveLayout(foldEvents(logOf(buildFormDocument)), 0);
  assert.equal(badSize.kind === 'refusal' && badSize.refusal.rule, 'rung09_underdetermined', 'a non-positive projection is refused');
  const orphan = solveLayout(foldEvents(logOf(buildOrphanDoc)), WIDTHS.desktop);
  assert.equal(orphan.kind === 'refusal' && orphan.refusal.rule, 'rung09_orphan_constraint', 'a target no box has is refused');
  const chain = solveLayout(foldEvents(logOf(buildChainDoc)), WIDTHS.desktop);
  assert.equal(chain.kind === 'refusal' && chain.refusal.rule, 'rung09_constraint_on_constraint', 'a constraint on a constraint node is refused');
  const geometry = solveLayout(foldEvents(logOf(buildGeometryDoc)), WIDTHS.desktop);
  assert.equal(geometry.kind === 'refusal' && geometry.refusal.rule, 'rung09_solved_geometry', 'a declared width beside an equal is refused');
  const minMax = solveLayout(
    foldEvents(
      logOf((engine, t) => {
        engine.append(t, 'human', 'mark_open', 'doc', {});
        engine.append(t, 'human', 'set', `${RUNG09}/box/1`, { min: 200, max: 100, h: 48 });
        engine.append(t, 'human', 'mark_close', 'doc', {});
      }),
    ),
    WIDTHS.desktop,
  );
  assert.equal(minMax.kind === 'refusal' && minMax.refusal.rule, 'rung09_layout_unsolvable', 'min above max has no solution');
});

test('rung09: a non-canonical box index is refused, never silently conflated with a real box', async () => {
  await initWasm();
  const impostor = solveLayout(
    foldEvents(
      logOf((engine, t) => {
        engine.append(t, 'human', 'mark_open', 'doc', {});
        engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
        engine.append(t, 'human', 'set', `${RUNG09}/box/1`, { w: 200, h: 64 });
        engine.append(t, 'human', 'set', `${RUNG09}/box/1abc`, { w: 300, h: 48 });
        engine.append(t, 'human', 'mark_close', 'doc', {});
      }),
    ),
    WIDTHS.desktop,
  );
  assert.equal(impostor.kind === 'refusal', true, 'a non-digit box index refuses, not silently conflation');
  assert.equal(impostor.kind === 'refusal' && impostor.refusal.rule, 'rung09_constraint_kind', 'the impostor index names the closed-set refusal');
  const leadingZero = solveLayout(
    foldEvents(
      logOf((engine, t) => {
        engine.append(t, 'human', 'mark_open', 'doc', {});
        engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
        engine.append(t, 'human', 'set', `${RUNG09}/box/1`, { w: 200, h: 64 });
        engine.append(t, 'human', 'set', `${RUNG09}/box/01`, { w: 300, h: 48 });
        engine.append(t, 'human', 'mark_close', 'doc', {});
      }),
    ),
    WIDTHS.desktop,
  );
  assert.equal(leadingZero.kind === 'refusal' && leadingZero.refusal.rule, 'rung09_constraint_kind', 'a leading-zero index is refused, never conflated');
  const clean = solveLayout(foldEvents(logOf(buildFormDocument)), WIDTHS.desktop);
  assert.equal(clean.kind, 'ok', 'the canonical document still solves');
});
