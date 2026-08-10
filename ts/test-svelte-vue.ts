//! The svelte/vue emitter gate (product-horizon: "Svelte/Vue importers behind
//! the registered entry points"). A brownfield fixture imports through the
//! registry with zero refusals, folds to a grammar-valid state, and emits one
//! deterministic single-file component per node path. The honest round trip:
//! a representable document's emitted markup re-imports through the same
//! registry importer to the same document events, and a component reference
//! in an emitted tree is refused by name — the emit never drops a construct
//! silently.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { foldEvents, validateState, type Kind, type State } from './index.ts';
import { importSource, registry } from './adapters/registry.ts';
import { toApp } from './ir/toApp.ts';

interface FixtureCase {
  readonly id: 'svelte' | 'vue';
  readonly file: string;
  readonly root: string;
}

const CASES: readonly FixtureCase[] = [
  { id: 'svelte', file: 'ts/adapters/svelte/fixtures/panel.svelte', root: 'svelte/root' },
  { id: 'vue', file: 'ts/adapters/vue/fixtures/page.vue', root: 'vue/root' },
];

function extOf(id: 'svelte' | 'vue'): string {
  return id === 'svelte' ? 'svelte' : 'vue';
}

interface EventRecord {
  readonly kind: Kind;
  readonly path: string;
  readonly fields: Readonly<Record<string, number>>;
}

function collector(): { readonly records: EventRecord[]; append: (kind: Kind, path: string, fields: Readonly<Record<string, number>>) => void } {
  const records: EventRecord[] = [];
  return {
    records,
    append: (kind, path, fields) => records.push({ kind, path, fields }),
  };
}

function logFrom(records: readonly EventRecord[]): string {
  return (
    records
      .map((a, i) => JSON.stringify({ seq: i, t: 1000 + i, w: 'import', kind: a.kind, payload: { path: a.path, fields: a.fields } }))
      .join('\n') + '\n'
  );
}

function setEvents(records: readonly EventRecord[]): ReadonlyArray<{ readonly path: string; readonly fields: Readonly<Record<string, number>> }> {
  return records.filter((r) => r.kind === 'set').map((r) => ({ path: r.path, fields: r.fields }));
}

function emitOf(id: 'svelte' | 'vue'): (state: State, rootPath: string) => ReadonlyArray<{ readonly path: string; readonly body: string }> {
  const entry = registry.find((e) => e.id === id)!;
  assert.ok(entry.emit, `${id} entry emits`);
  return entry.emit!;
}

function planBody(id: 'svelte' | 'vue', body: string) {
  const entry = registry.find((e) => e.id === id)!;
  assert.ok(entry.importer, `${id} entry imports`);
  return entry.importer!.plan(body);
}

for (const c of CASES) {
  test(`emit: ${c.id} brownfield fixture imports, folds valid, and emits deterministic files`, () => {
    const source = fs.readFileSync(new URL('../' + c.file, import.meta.url), 'utf8');
    const rec = collector();
    const plan = importSource(rec.append, c.id, source, c.root);
    assert.deepEqual(plan.refusals, [], `${c.id} fixture imports with zero refusals`);
    const state = foldEvents(logFrom(rec.records));
    assert.equal(validateState(state), null, 'the folded state is grammar-valid');

    const emit = emitOf(c.id);
    const first = emit(state, c.root);
    const second = emit(state, c.root);
    assert.deepEqual(second, first, 'emit is deterministic');
    assert.ok(first.length > 0, 'emit produced files');
    for (const file of first) {
      assert.ok(file.path.length > 0 && file.body.length > 0, 'files are non-empty');
    }
    assert.ok(first.some((f) => f.path === `${c.root}.${extOf(c.id)}`), 'the root emits a single-file component');
  });

  test(`emit: ${c.id} text content round-trips import -> fold -> emit -> re-import`, () => {
    const source =
      c.id === 'svelte'
        ? '<div style="left: 10px; top: 20px; width: 200px; height: 100px">Hello World</div>'
        : '<template><div style="left: 10px; top: 20px; width: 200px; height: 100px">Hello World</div></template>';
    const rec = collector();
    importSource(rec.append, c.id, source, c.root);
    const state = foldEvents(logFrom(rec.records));
    const textPaths = Object.keys(state).filter((p) => p.startsWith('content:'));
    assert.equal(textPaths.length, 1, 'the text is a path-carried content node');
    assert.match(textPaths[0]!, /^content:.*Hello%20World$/);

    const files = emitOf(c.id)(state, c.root);
    assert.equal(files.length, 1, 'a text leaf emits exactly one file');
    const body = files[0]!.body;
    assert.ok(body.includes('Hello World'), 'the decoded text is rendered in the emitted markup');

    const replan = planBody(c.id, body);
    assert.deepEqual(replan.refusals, [], 'text-emitting markup re-imports with zero refusals');
    // The round-trip is proved at the canonical App level, not the raw-event
    // level: the canonical model intentionally normalizes the HTML-tag hint
    // (a text leaf becomes NText → span, IR-3), so raw `tag` fields differ by
    // construction. What must survive is the document — compare Apps (the
    // IR-4 round-trip law applied to the emit→re-import seam).
    const appBefore = toApp(state);
    assert.ok(!(appBefore instanceof Error), 'source folds to a canonical App');
    const reState = foldEvents(logFrom(replan.events.map((e) => ({ kind: 'set' as Kind, path: e.path, fields: e.fields }))));
    const appAfter = toApp(reState);
    assert.ok(!(appAfter instanceof Error), 're-import folds to a canonical App');
    assert.deepEqual(appAfter, appBefore, 'emit preserves the document at the canonical level');
  });

  test(`emit: ${c.id} a representable leaf re-imports to the same document events`, () => {
    const source =
      c.id === 'svelte'
        ? '<div style="left: 10px; top: 20px; width: 200px; height: 100px"></div>'
        : '<template><div style="left: 10px; top: 20px; width: 200px; height: 100px"></div></template>';
    const rec = collector();
    importSource(rec.append, c.id, source, c.root);
    const state = foldEvents(logFrom(rec.records));
    const files = emitOf(c.id)(state, c.root);
    assert.equal(files.length, 1, 'a leaf emits exactly one file');
    const body = files[0]!.body;

    const replan = planBody(c.id, body);
    assert.deepEqual(replan.refusals, [], 'emitted markup re-imports with zero refusals');
    assert.deepEqual(replan.events, setEvents(rec.records), 're-import plans the same document events');
  });

  test(`emit: ${c.id} an emitted tree names its component references, never drops them`, () => {
    const source = fs.readFileSync(new URL('../' + c.file, import.meta.url), 'utf8');
    const rec = collector();
    importSource(rec.append, c.id, source, c.root);
    const state = foldEvents(logFrom(rec.records));
    const files = emitOf(c.id)(state, c.root);
    assert.ok(files.length > 1, 'a tree emits more than one file');
    const root = files.find((f) => f.path === `${c.root}.${extOf(c.id)}`)!;
    const replan = planBody(c.id, root.body);
    const componentRefusals = replan.refusals.filter((r) => r.construct.startsWith('component:'));
    assert.ok(componentRefusals.length > 0, 'component references are refused by name in a re-import');
    const rootEvent = setEvents(rec.records).find((e) => e.path === c.root)!;
    assert.deepEqual(
      replan.events.find((e) => e.path === c.root),
      rootEvent,
      'the root node itself re-imports identically',
    );
  });
}

test('emit: a vue single-file component wraps its tree in a template section', () => {
  const rec = collector();
  importSource(
    rec.append,
    'vue',
    '<template><div style="left: 0px; top: 0px; width: 100px; height: 60px"></div></template>',
    'vue/root',
  );
  const state = foldEvents(logFrom(rec.records));
  const files = emitOf('vue')(state, 'vue/root');
  const root = files[0]!.body;
  assert.ok(root.startsWith('<template>'), 'vue emits a template-wrapped single-file component');
});
