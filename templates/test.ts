//! templates/test.ts — the depth-gate suite (openspec/changes/templates).
//!
//! The falsifiable claims, all headless: a template folds grammar-valid,
//! carries its version and its lineage, emits at or above the depth floor,
//! re-emits byte-identically, and the registry's ladder union covers the full
//! ladder. Every refusal names its rule; the negative probes pin each name.
//! NOT PROVEN by this suite (printed, never hidden): visual quality (the
//! user's verdict), text content, generation beyond the emitted tree.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents, LogEngine, type Kind } from '../ts/canvas/binding.ts';
import { validateState } from '../ts/index.ts';
import { emitReactFiles } from '../ts/adapters/react/emit.ts';
import { TEMPLATES, byId } from './registry.ts';
import { gateTemplate, gateRegistry } from './gate.ts';
import { LADDER_LAYERS, MIN_COMPONENTS, type Template } from './model.ts';

const fold = (log: string) => foldEvents(log);

test('templates: every shipped template gates green with a measured ladder', async () => {
  await initWasm();
  for (const t of TEMPLATES) {
    const r = gateTemplate(t, fold);
    assert.equal(r.ok, true, `${t.id} gates green: ${JSON.stringify(r.refusal)}`);
    if (!r.ok) continue;
    assert.ok(r.components >= MIN_COMPONENTS, `${t.id} emits ${r.components} >= ${MIN_COMPONENTS}`);
    assert.ok(r.bytes > 0, `${t.id} emits bytes`);
    assert.equal(validateState(fold(t.build())), null, `${t.id} folds valid`);
    const covered = LADDER_LAYERS.filter((l) => r.ladder[l]);
    assert.ok(covered.length >= 1, `${t.id} exercises at least one ladder layer`);
  }
});

test('templates: the registry union covers the full ladder', async () => {
  await initWasm();
  const g = gateRegistry(TEMPLATES, fold);
  assert.equal(g.ok, true, `union missing: ${JSON.stringify(g.missing)}`);
  for (const layer of LADDER_LAYERS) {
    assert.equal(g.union[layer], true, `union covers ${layer}`);
  }
});

test('templates: a registered id resolves, an unregistered build refuses by name', async () => {
  await initWasm();
  assert.ok(byId('landing') !== null, 'landing resolves');
  assert.equal(byId('not-a-template'), null, 'unknown id refuses at the registry boundary');
});

test('templates: the launch ten ship with the day pass (LAUNCH-01)', async () => {
  await initWasm();
  const launchTen = ['hero', 'landing', 'product', 'list', 'tool', 'portfolio', 'dash', 'marketing', 'import-demo', 'motion-showcase'];
  for (const id of launchTen) {
    assert.ok(byId(id) !== null, `${id} is in the registry`);
  }
});

test('templates: at least one template carries text content', async () => {
  await initWasm();
  let foundText = false;
  for (const t of TEMPLATES) {
    const state = fold(t.build());
    if (Object.keys(state).some(k => k.startsWith('content:'))) {
      foundText = true;
      break;
    }
  }
  assert.ok(foundText, 'at least one template contains a content: node');
});

test('templates: the lineage node journals the derivation in the document', async () => {
  await initWasm();
  for (const t of TEMPLATES) {
    const state = fold(t.build());
    const lineage = state[`meta/template/${t.id}`];
    assert.ok(lineage !== undefined, `${t.id} carries meta/template/${t.id}`);
    assert.equal(lineage!['rung'], t.rung, `${t.id} names its source rung ${t.rung}`);
  }
});

test('templates: an underived candidate refuses template_not_derived with zero emits', async () => {
  await initWasm();
  const state = fold(templatesUnderived.build());
  const refusal = gateTemplate(templatesUnderived, fold);
  assert.equal(refusal.ok, false, 'the underived candidate fails the gate');
  if (refusal.ok) return;
  assert.equal(refusal.refusal.rule, 'template_not_derived');
  assert.equal(refusal.refusal.path, 'meta/template/underived');
  assert.equal(refusal.components, 0, 'zero components emitted');
  assert.equal(validateState(state), null, 'the candidate itself folds valid — only the lineage is missing');
});

test('templates: a version-less candidate refuses template_missing_version', async () => {
  await initWasm();
  const refusal = gateTemplate(templatesVersionless, fold);
  assert.equal(refusal.ok, false, 'the version-less candidate fails the gate');
  if (refusal.ok) return;
  assert.equal(refusal.refusal.rule, 'template_missing_version');
  assert.equal(refusal.refusal.path, 'meta/version');
});

test('templates: a grammar-invalid candidate refuses template_folds_invalid naming the path', async () => {
  await initWasm();
  const refusal = gateTemplate(templatesBroken, fold);
  assert.equal(refusal.ok, false, 'the grammar-invalid candidate fails the gate');
  if (refusal.ok) return;
  assert.equal(refusal.refusal.rule, 'template_folds_invalid');
  assert.ok(refusal.refusal.path.length > 0, 'the refusal names the offending path');
});

test('templates: a shallow candidate refuses template_below_depth', async () => {
  await initWasm();
  const refusal = gateTemplate(templatesShallow, fold);
  assert.equal(refusal.ok, false, 'the shallow candidate fails the gate');
  if (refusal.ok) return;
  assert.equal(refusal.refusal.rule, 'template_below_depth');
  assert.equal(refusal.refusal.path, 'shallow');
});

test('templates: the gate is deterministic — the same log re-emits the same bytes', async () => {
  await initWasm();
  for (const t of TEMPLATES) {
    const state = fold(t.build());
    const files = emitReactFiles(state, t.root);
    const again = emitReactFiles(fold(t.build()), t.root);
    assert.deepEqual(files, again, `${t.id} re-emits byte-identical files`);
  }
});

test('templates: every gate refusal in the negative probes is named (zero unnamed refusals)', async () => {
  await initWasm();
  const probes = [templatesUnderived, templatesVersionless, templatesBroken, templatesShallow];
  for (const p of probes) {
    const r = gateTemplate(p, fold);
    assert.equal(r.ok, false, `${p.id} is a negative probe`);
    if (r.ok) continue;
    assert.ok(r.refusal.rule.length > 0, `${p.id} refusal names its rule`);
    assert.ok(!r.refusal.rule.includes('SyntaxError'), `${p.id} never leaks an unnamed error: ${r.refusal.rule}`);
    assert.ok(!r.refusal.rule.includes('Error:'), `${p.id} never leaks a raw message: ${r.refusal.rule}`);
  }
});

// ---------------------------------------------------------------------------
// The negative probes — real documents that fail one named rule each. They
// mirror the sweep-5 lesson: a gate that only passes because a sentence exists
// is a defective gate; these prove each refusal fires.
// ---------------------------------------------------------------------------

function probeLog(build: (append: Append) => void): string {
  const engine = new LogEngine();
  let t = 0;
  const append: Append = (kind, path, fields) => {
    engine.append(t, 'human', kind, path, fields);
    t += 1;
  };
  build(append);
  const log = engine.events();
  engine.free();
  return log;
}

type Append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>) => void;

const gesture = (append: Append, path: string, fields: Readonly<Record<string, number>>): void => {
  append('mark_open', path, {});
  append('set', path, fields);
  append('mark_close', path, {});
};

const templatesUnderived: Template = {
  id: 'underived',
  rung: 1,
  rungName: 'rung-01',
  root: 'underived',
  build: () =>
    probeLog((append) => {
      gesture(append, 'meta/version', { major: 0, minor: 1, patch: 0 });
      gesture(append, 'underived', { tag: 4, x: 0, y: 0, w: 640, h: 360 });
      gesture(append, 'underived/1', { tag: 0, x: 24, y: 24, w: 280, h: 120 });
      gesture(append, 'underived/2', { tag: 0, x: 336, y: 24, w: 280, h: 120 });
      gesture(append, 'underived/3', { tag: 6, x: 24, y: 288, w: 592, h: 48 });
    }),
};

const templatesVersionless: Template = {
  id: 'versionless',
  rung: 1,
  rungName: 'rung-01',
  root: 'versionless',
  build: () =>
    probeLog((append) => {
      gesture(append, 'meta/template/versionless', { rung: 1 });
      gesture(append, 'versionless', { tag: 4, x: 0, y: 0, w: 640, h: 360 });
      gesture(append, 'versionless/1', { tag: 0, x: 24, y: 24, w: 280, h: 120 });
      gesture(append, 'versionless/2', { tag: 0, x: 336, y: 24, w: 280, h: 120 });
      gesture(append, 'versionless/3', { tag: 6, x: 24, y: 288, w: 592, h: 48 });
    }),
};

const templatesBroken: Template = {
  id: 'broken',
  rung: 1,
  rungName: 'rung-01',
  root: 'broken',
  build: () =>
    probeLog((append) => {
      gesture(append, 'meta/version', { major: 0, minor: 1, patch: 0 });
      gesture(append, 'meta/template/broken', { rung: 1 });
      gesture(append, 'broken', { tag: 4, x: 0, y: 0, w: 640, h: 360 });
      // An orphan wire: the from endpoint has no field on any node — the
      // grammar refuses `orphan_wire` before the gate even measures depth.
      gesture(append, 'wire:missing.node.x->broken.x', { active: 1 });
    }),
};

const templatesShallow: Template = {
  id: 'shallow',
  rung: 1,
  rungName: 'rung-01',
  root: 'shallow',
  build: () =>
    probeLog((append) => {
      gesture(append, 'meta/version', { major: 0, minor: 1, patch: 0 });
      gesture(append, 'meta/template/shallow', { rung: 1 });
      gesture(append, 'shallow', { tag: 4, x: 0, y: 0, w: 640, h: 360 });
    }),
};

const notProven = [
  'NOT PROVEN: visual quality of any template\'s emitted surface — the user judges (Face Law).',
  'NOT PROVEN: generation beyond a template\'s own emitted tree — model-contract\'s wedge.',
] as const;

for (const line of notProven) {
  console.log(`templates: ${line}`);
}
