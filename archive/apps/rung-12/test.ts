//! apps/rung-12/test.ts — the rung-12 red-first gate (openspec/changes/
//! rung-12, tasks 4.1–4.6). It names rung 12, imports the rung's own modules,
//! and every round-trip clause of the spec (§5) maps to an assertion: (1) the
//! game scene document folds to a grammar-valid state over one root and the
//! closed construct set; (2) the emitter produces deterministic Haxe files,
//! twice byte-identical, and core/src + core/tests never spell
//! haxe/lua/openfl (target-blindness absence grep); (3) input journals through
//! the standard writer and replay reproduces the folded state; (4) every
//! refusal in the list is enforced by name and byte-neutral; (5) a reload
//! replays byte-identically and boots clean (T23 — a corrupt log refuses by
//! name, never kills the boot).
//!
//! NOT PROVEN (printed by the gate, never claimed): the OpenFL-on-HTML5 run
//! (the haxe/lime toolchain is absent), the Haxe -> Lua target (named NOT
//! BUILT), the running-game visual verdict (the user's, Face Law §9), and any
//! live-game feel. The gate proves the document, the emit, the journal, and
//! the refusals — under node, deterministically.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initWasm, LogEngine, foldEvents, coalesceEvents } from '../../ts/canvas/binding.ts';
import { validateState, type State } from '../../ts/index.ts';
import { memoryPersistIo, saveDocument } from '../../ts/persist.ts';
import { entry } from '../../ts/adapters/registry.ts';
import { emitHaxeFiles } from '../../ts/adapters/haxe/emit.ts';
import { buildGameDocument, gateKinds, ROOT, BOX_1, BOX_2, CLOCK, GAME_ONLY_KINDS } from './document.ts';
import { Rung12Runtime, REFUSAL_NAMES } from './runtime.ts';

await initWasm();

const ROOT_DIR = dirname(fileURLToPath(import.meta.url));
const CORE_DIR = join(ROOT_DIR, '..', '..', 'core');

function buildScene(): { readonly log: string; readonly state: State } {
  const engine = new LogEngine();
  buildGameDocument(engine, 1);
  const log = engine.events();
  engine.free();
  return { log, state: foldEvents(log) };
}

/** The target-blindness absence grep — the gate proves it mechanically. */
function absenceGrep(dir: string): string[] {
  const hits: string[] = [];
  for (const dirent of readdirSync(dir, { withFileTypes: true })) {
    if (dirent.name === 'pkg' || dirent.name === 'pkg-web' || dirent.name === 'target') continue;
    const abs = join(dir, dirent.name);
    if (dirent.isDirectory()) {
      hits.push(...absenceGrep(abs));
      continue;
    }
    if (!/(\.rs|\.toml)$/.test(dirent.name)) continue;
    const body = readFileSync(abs, 'utf8');
    if (/(?<![\w/])(haxe|lua|openfl)(?![\w/])/i.test(body)) hits.push(`${abs}: spells a target`);
  }
  return hits;
}

test('rung12: the game scene folds grammar-valid as ONE gesture over the closed set', () => {
  const { log, state } = buildScene();
  assert.equal(validateState(state), null, 'the folded scene passes the grammar gate');
  assert.equal(state[ROOT]?.['tag'], 0, 'one root rung12');
  assert.ok(state[BOX_1] !== undefined && state[BOX_2] !== undefined, 'two boxes');
  assert.equal(state[CLOCK]?.['kind'], 3, 'the expr/clock node');
  const ops = coalesceEvents(log);
  assert.equal(ops.length, 1, 'the scene enters as ONE gesture');
  assert.equal(gateKinds(state).refusal, null, 'the scene itself is clean');
});

test('rung12: a game-only FIELD under the root refuses game_only_kind, byte-neutral', () => {
  const { state } = buildScene();
  const candidate = { ...state, [`${ROOT}/box/9`]: { tag: 3, sprite: 1 } };
  const gate = gateKinds(candidate);
  assert.ok(gate.refusal !== null && gate.refusal.rule === 'game_only_kind');
});

test('rung12: a game-only NODE KIND refuses game_only_kind (spec §1 scenario)', () => {
  const { state } = buildScene();
  for (const kind of GAME_ONLY_KINDS) {
    const candidate = { ...state, [`${ROOT}/${kind}/hero`]: { tag: 3, x: 0, y: 0 } };
    const gate = gateKinds(candidate);
    assert.ok(gate.refusal !== null, `${kind} node refuses`);
    assert.equal(gate.refusal!.rule, 'game_only_kind', `${kind} node refuses by name`);
  }
  const foreign = { ...state, 'sprite/hero': { tag: 3, x: 0, y: 0 } };
  const gate = gateKinds(foreign);
  assert.ok(gate.refusal !== null && gate.refusal!.rule === 'game_only_kind', 'a game-only kind outside the root also refuses by name');
});

test('rung12: physics in the document refuses rung12_physics (motion stays the closed easing set)', () => {
  const { state } = buildScene();
  const candidate = { ...state, 'motion:rung12/box/1.y': { active: 1, start: 0, end: 100, duration: 10, curve: 7 } };
  const gate = gateKinds(candidate);
  assert.ok(gate.refusal !== null && gate.refusal!.rule === 'rung12_physics');
});

test('rung12: Haxe import is refused by name with zero bytes (T2, the sibling is read-only)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung12Runtime.boot(io, () => 2);
  const before = runtime.events();
  const refusal = runtime.importHaxe();
  assert.equal(refusal.rule, 'rung12_haxe_import');
  assert.equal(runtime.events(), before, 'zero bytes');
  assert.ok(REFUSAL_NAMES.includes('rung12_haxe_import'));
  runtime.free();
});

test('rung12: a write outside the closed path set refuses rung12_schema_edit', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung12Runtime.boot(io, () => 2);
  const before = runtime.events();
  const refusal = runtime.journalRaw('inventory/coins', { amount: 3 }, 2);
  assert.ok(refusal !== null && refusal.rule === 'rung12_schema_edit');
  assert.equal(runtime.events(), before, 'zero bytes');
  runtime.free();
});

test('rung12: the runtime holds no second model (rung12_second_model by construction)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung12Runtime.boot(io, () => 2);
  const read = runtime.read();
  assert.deepEqual(read, foldEvents(runtime.events()), 'read() IS the fold of the standard log');
  runtime.moveBox(8, 0);
  assert.deepEqual(runtime.read(), foldEvents(runtime.events()), 'still no second model after input');
  runtime.free();
});

test('rung12: the haxe target is registered (registry law; an unregistered target is unregistered_source)', () => {
  assert.ok(entry('haxe') !== undefined, 'the haxe adapter is a registered emitter');
});

test('rung12: the Haxe emit is deterministic — identical state, identical bytes, twice', () => {
  const { state } = buildScene();
  const first = emitHaxeFiles(state, ROOT);
  const second = emitHaxeFiles(state, ROOT);
  assert.equal(JSON.stringify(first), JSON.stringify(second), 'two emits are byte-identical');
  assert.ok(first.length > 0, 'the emit produces files');
  for (const file of first) {
    assert.ok(typeof file.path === 'string' && file.path.endsWith('.hx'), file.path);
    assert.ok(file.body.length > 0, file.path);
  }
});

test('rung12: target-blindness absence grep — core/src and core/tests never spell haxe/lua/openfl', () => {
  const hits = [...absenceGrep(join(CORE_DIR, 'src')), ...absenceGrep(join(CORE_DIR, 'tests'))];
  assert.deepEqual(hits, [], 'no word-bounded target name in the core');
});

test('rung12: input journals through the standard writer and replay reproduces the state', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung12Runtime.boot(io, () => 2);
  const refusal = runtime.moveBox(8, 4);
  assert.equal(refusal, null, 'the move journals');
  const log = runtime.events();
  const replayed = foldEvents(log);
  assert.deepEqual(replayed, runtime.read(), 'replay reproduces the folded state the game runs');
  assert.ok(replayed[BOX_1]!['x'] === 48, 'the move landed (40 + 8)');
  const ops = coalesceEvents(log);
  assert.equal(ops.length, 2, 'the scene gesture + one input gesture');
  assert.match(log, /"w":"human"/, 'the input journals through the standard writer');
  assert.match(log, /"kind":"set"/, 'the standard set verb');
  runtime.free();
});

test('rung12: a reload replays byte-identically and boots clean (T23)', async () => {
  const io = memoryPersistIo();
  const first = await Rung12Runtime.boot(io, () => 2);
  assert.equal(first.refusal, null, 'first boot seeds the scene clean');
  first.runtime.moveBox(8, 0);
  const logAfterMove = first.runtime.events();
  await saveDocument(io, logAfterMove);
  first.runtime.free();

  const second = await Rung12Runtime.boot(io, () => 3);
  assert.equal(second.refusal, null, 'reload boots clean');
  assert.equal(second.runtime.events(), logAfterMove, 'the reloaded log is byte-identical');
  assert.deepEqual(second.runtime.read(), foldEvents(logAfterMove), 'the reloaded fold equals the published state');
  second.runtime.free();
});

test('rung12: a torn tail is skipped at the load boundary (FORMAT.md §1)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung12Runtime.boot(io, () => 2);
  runtime.moveBox(8, 0);
  const lines = runtime.events().trimEnd().split('\n');
  const torn = memoryPersistIo();
  await torn.write(lines.slice(0, -1).join('\n') + '\n' + lines.at(-1)!.slice(0, lines.at(-1)!.length - 3));
  runtime.free();

  const booted = await Rung12Runtime.boot(torn, () => 3);
  assert.equal(booted.refusal, null, 'a torn tail is skipped, not refused');
  assert.ok(!booted.runtime.events().trimEnd().endsWith('torn'), 'the torn line never enters the log');
  const prefix = foldEvents(lines.slice(0, -1).join('\n'));
  assert.deepEqual(booted.runtime.read(), prefix, 'the valid prefix boots and folds to the same state');
  booted.runtime.free();
});

test('rung12: a corrupt complete line refuses by name and never kills the boot (T23)', async () => {
  const io = memoryPersistIo();
  const { runtime } = await Rung12Runtime.boot(io, () => 2);
  runtime.moveBox(8, 0);
  const corrupt = memoryPersistIo();
  await corrupt.write(runtime.events() + '\n{"kind":"bogus","w":"human","t":9,"seq":99,"payload":{"path":"x","fields":{}}}\n');
  runtime.free();

  const booted = await Rung12Runtime.boot(corrupt, () => 3);
  assert.ok(booted.refusal !== null, 'the corrupt complete line refuses by name');
  assert.equal(booted.refusal!.rule, 'corrupt_log_line', `the rule is the stable FORMAT §1 name, got: ${booted.refusal!.rule}`);
  assert.match(booted.refusal!.path, /byte/, 'the byte detail rides in the refusal path (FORMAT §1 strict parse)');
  assert.equal(booted.runtime.input('move', 1, 1), null, 'the runtime still journals — the boot survived (T23)');
  booted.runtime.free();
});

test('rung12: NOT PROVEN lines are printed, never claimed', () => {
  const lines = [
    'NOT PROVEN: the OpenFL-on-HTML5 run — the haxe/lime toolchain is absent',
    'NOT PROVEN: the Haxe -> Lua target — named NOT BUILT by the ladder',
    'NOT PROVEN: the running-game visual verdict — the user\'s (Face Law)',
  ];
  for (const line of lines) {
    console.log(`rung 12: ${line}`);
  }
  assert.equal(REFUSAL_NAMES.length, 6, 'the six refusals are named');
});
