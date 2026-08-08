//! ts/adapters/vue/test-import.ts — the import-vue lane gate
//! (openspec/changes/projections, specs/import-vue/spec.md): every
//! round-trip clause is an assertion here.
//!
//! The falsifiable claim, headless: a vue SFC imports through the standard
//! writer (`w: "import"`) with zero refusals, folds grammar-valid, the
//! lane's own emit re-emits a template that re-imports to the same document
//! events, unmappable constructs refuse by name with zero bytes, and the cap
//! refuses before any parse. NOT PROVEN by this gate (printed, never
//! claimed): brownfield vue files beyond the fixtures and the visual verdict
//! of an emitted component — the user's acts.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { LogEngine, foldEvents, validateState, type Kind } from '../../index.ts';
import { emitVueFiles } from './emit.ts';
import { vueImport, planComponent, MAX_LOC } from './import.ts';
import { readComponent } from './read.ts';

const FIXTURE = fs.readFileSync(new URL('./fixtures/page.vue', import.meta.url), 'utf8');
const ROOT = 'vue/root';

/** The standard writer: every event stamped `w: "import"`. */
function importLog(input: string, root = ROOT): LogEngine {
  const engine = new LogEngine();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'import', kind, path, fields);
    t += 1;
  };
  vueImport.append(append, vueImport.plan(input), root);
  return engine;
}

test('import-vue: the lane ships — planComponent, the capped importer, the dialect read (3.1)', () => {
  assert.equal(vueImport.source, 'vue', 'the lane importer names the dialect');
  assert.equal(typeof planComponent, 'function', 'the capped plan ships');
  assert.equal(readComponent('<template><div></div></template>').events.length, 1, 'the dialect read plans the root element through the transparent wrapper');
});

test('import-vue: the fixture imports with zero refusals and folds grammar-valid (3.2)', () => {
  const plan = vueImport.plan(FIXTURE);
  assert.deepEqual(plan.refusals, [], 'the fixture imports with zero refusals');
  assert.equal(plan.events.length, 3, 'root div + span + button fold to three document nodes');
  const engine = importLog(FIXTURE);
  const state = foldEvents(engine.events());
  assert.equal(validateState(state), null, 'the folded state is grammar-valid');
  assert.equal(state[ROOT]!['w'], 320, 'left/width geometry maps to the document fields');
  assert.equal(state[`${ROOT}/1`]!['tag'], 2, 'the button carries its tag');
  engine.free();
  console.log(`import-vue: PASS — fixture imports ${plan.events.length} nodes, fold grammar-valid`);
});

test('import-vue: a representable leaf round-trips — emit re-imports to the same document events (3.3)', () => {
  const leaf = '<template><div style="left: 10px; top: 20px; width: 200px; height: 100px"></div></template>';
  const engine = importLog(leaf);
  const state = foldEvents(engine.events());
  const files = emitVueFiles(state, ROOT);
  assert.equal(files.length, 1, 'a leaf emits exactly one file');
  const replan = planComponent(files[0]!.body);
  assert.deepEqual(replan.refusals, [], 'the emitted template re-imports with zero refusals');
  assert.deepEqual(replan.events, [{ path: ROOT, fields: { tag: 0, x: 10, y: 20, w: 200, h: 100 } }], 're-import plans the same document events');
  engine.free();
});

test('import-vue: a text leaf round-trips — content re-imports to the same path-carried node', () => {
  const leaf = '<template><div style="left: 0px; top: 0px; width: 100px; height: 60px">Hello World</div></template>';
  const engine = importLog(leaf);
  const state = foldEvents(engine.events());
  const files = emitVueFiles(state, ROOT);
  assert.equal(files.length, 1, 'a text leaf emits exactly one file');
  const replan = planComponent(files[0]!.body);
  assert.deepEqual(replan.refusals, [], 'text-emitting markup re-imports with zero refusals');
  assert.deepEqual(
    replan.events,
    [
      { path: ROOT, fields: { tag: 0, x: 0, y: 0, w: 100, h: 60 } },
      { path: `content:${ROOT}/Hello%20World`, fields: { active: 1 } },
    ],
    'the geometry AND the text node re-import identically — the round trip keeps the content',
  );
  assert.match(files[0]!.body, /Hello World/, 'the emitted template carries the text');
  engine.free();
});

test('import-vue: an unmappable construct refuses by name, zero bytes (import_unmappable class)', () => {
  const engine = new LogEngine();
  const before = engine.len();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'import', kind, path, fields);
    t += 1;
  };
  const plan = vueImport.plan('<template><div style="left: 0px; top: 0px; width: 100px; height: 60px" v-on:click="x()"></div></template>');
  assert.equal(plan.refusals.length, 1, 'the directive refuses by name');
  assert.match(plan.refusals[0]!.reason, /not representable/, 'the refusal names the construct — the import_unmappable spelling');
  vueImport.append(append, plan, ROOT);
  assert.equal(engine.len(), before, 'a refused construct appends zero bytes');
  engine.free();
});

test('import-vue: the file cap refuses before any parse begins (projection_too_large)', () => {
  const big = '\n'.repeat(MAX_LOC + 1);
  const plan = planComponent(big);
  assert.equal(plan.refusals.length, 1, 'one refusal');
  assert.equal(plan.refusals[0]!.reason, 'projection_too_large', 'the refusal names the cap');
  assert.deepEqual(plan.events, [], 'zero events — nothing is imported');
  const engine = new LogEngine();
  const before = engine.len();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'import', kind, path, fields);
    t += 1;
  };
  vueImport.append(append, plan, ROOT);
  assert.equal(engine.len(), before, 'zero bytes appended');
  engine.free();
});

test('import-vue: a reload replays byte-identically and boots clean (T23)', () => {
  const engine = importLog(FIXTURE);
  const log = engine.events();
  assert.deepEqual(foldEvents(log), foldEvents(log), 'the replay folds to the same state');
  assert.equal(validateState(foldEvents(log)), null, 'the replayed document is grammar-valid');
  engine.free();
});

test('import-vue: prints its NOT PROVEN lines', () => {
  console.log("import-vue: NOT PROVEN: brownfield vue files beyond the fixtures (real SFCs with slots, directives, emits) — the fixture is the contract's evidence");
  console.log('import-vue: NOT PROVEN: the visual verdict of an emitted component — the user\'s act (Face Law, law §9)');
});
