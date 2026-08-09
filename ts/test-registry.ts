//! The adapter registry gate (product-horizon: "Add adapter registries").
//! The registry is the closed index of every target and provider language the
//! workbench may publish to; these tests prove the registry is complete, every
//! fixture folds to a grammar-valid state, implemented emitters are
//! deterministic, and the core never spells a registry id.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { foldEvents, validateState, type State } from './index.ts';
import { BLIND_NEEDLES, importSource, registry } from './adapters/registry.ts';
import type { ProjectionEvent } from './adapters/contract.ts';

const PINNED_IDS = ['react', 'flutter', 'svelte', 'vue', 'tokens', 'next', 'python', 'haxe'] as const;

function listRsFiles(dir: URL): URL[] {
  const out: URL[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = entry.isDirectory()
      ? new URL(entry.name + '/', dir.href)
      : new URL(entry.name, dir.href);
    if (entry.isDirectory()) {
      out.push(...listRsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.rs')) {
      out.push(full);
    }
  }
  return out;
}

function fixtureLog(fixture: readonly ProjectionEvent[]): string {
  const lines = fixture.map((event, seq) =>
    JSON.stringify({
      seq,
      t: 1000 + seq,
      w: 'import',
      kind: 'set',
      payload: { path: event.path, fields: event.fields },
    }),
  );
  return lines.join('\n') + '\n';
}

test('registry: the closed set of targets is complete and pinned', () => {
  const ids = registry.map((e) => e.id);
  assert.deepEqual(ids, [...PINNED_IDS], 'adding or removing a target must be a deliberate registry change');
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
});

test('registry: every entry carries a contract and a non-empty fixture', () => {
  for (const entry of registry) {
    assert.equal(typeof entry.contract, 'string', `${entry.id} contract is a string`);
    assert.ok(entry.contract.length > 0, `${entry.id} contract is non-empty`);
    assert.ok(entry.fixture.length > 0, `${entry.id} fixture is non-empty`);
    for (const event of entry.fixture) {
      assert.ok(event.path.length > 0, `${entry.id} fixture paths are non-empty`);
      assert.ok(Object.keys(event.fields).length > 0, `${entry.id} fixture fields are non-empty`);
    }
  }
});

test('registry: every fixture folds to a grammar-valid state', () => {
  for (const entry of registry) {
    const state: State = foldEvents(fixtureLog(entry.fixture));
    const refusal = validateState(state);
    assert.equal(refusal, null, `${entry.id} fixture folds invalid: ${refusal?.rule} at ${refusal?.path}`);
  }
});

test('registry: implemented emitters produce deterministic bytes from their fixture', () => {
  const implemented = registry.filter((e) => e.emit !== undefined);
  assert.deepEqual(implemented.map((e) => e.id), ['react', 'flutter', 'svelte', 'vue'], 'react, flutter, svelte, and vue emit today');
  for (const entry of implemented) {
    const state = foldEvents(fixtureLog(entry.fixture));
    const root = entry.fixture[0]!.path;
    const first = entry.emit!(state, root);
    const second = entry.emit!(state, root);
    assert.deepEqual(second, first, `${entry.id} emit is deterministic`);
    assert.ok(first.length > 0, `${entry.id} emit produced files`);
    for (const file of first) {
      assert.ok(file.path.length > 0 && file.body.length > 0, `${entry.id} files are non-empty`);
    }
  }
});

test('registry: the core never spells a target or provider id', () => {
  const files = [...listRsFiles(new URL('../core/src/', import.meta.url)), ...listRsFiles(new URL('../core/tests/', import.meta.url))];
  assert.ok(files.length > 0, 'core sources exist to audit');
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8').toLowerCase();
    for (const needle of BLIND_NEEDLES) {
      assert.equal(new RegExp(`\\b${needle}\\b`).test(content), false, `${file} contains forbidden needle '${needle}'`);
    }
  }
});

test('registry: import dispatch plans through each registered importer', () => {
  const cases: ReadonlyArray<{ readonly source: string; readonly input: string; readonly root: string }> = [
    {
      source: 'react',
      input: '<main><button></button></main>',
      root: 'react/root',
    },
    {
      source: 'svelte',
      input:
        '<div style="left:10px; top:20px; width:100px; height:60px"><button style="left:12px; top:24px; width:40px; height:20px"></button></div>',
      root: 'svelte/root',
    },
    {
      source: 'vue',
      input: '<template><div style="left:10px; top:20px; width:100px; height:60px"></div></template>',
      root: 'vue/root',
    },
  ];
  for (const c of cases) {
    const appended: string[] = [];
    const plan = importSource(
      (kind, path, fields) => appended.push(`${kind}:${path}:${Object.keys(fields).join(',')}`),
      c.source,
      c.input,
      c.root,
    );
    assert.deepEqual(plan.refusals, [], `${c.source} imports with zero refusals`);
    assert.ok(plan.events.length > 0, `${c.source} writes document events`);
    assert.ok(appended.length > 0, `${c.source} was appended through the sink`);
  }
});

test('registry: import dispatch refuses by name — no importer, and no entry at all', () => {
  const noImporter = importSource(
    () => assert.fail('nothing appends for a registered emitter without an importer'),
    'next',
    '<main></main>',
    'next/route',
  );
  assert.equal(noImporter.events.length, 0, 'a registered emitter without an importer writes no events');
  assert.deepEqual(noImporter.refusals[0], {
    path: 'next/route',
    construct: 'next',
    reason: 'no_importer',
  });

  const unknown = importSource(
    () => assert.fail('nothing appends for an unknown source'),
    'origami',
    '<main></main>',
    'origami/root',
  );
  assert.equal(unknown.events.length, 0, 'an unknown source writes no events');
  assert.deepEqual(unknown.refusals[0], {
    path: 'origami/root',
    construct: 'origami',
    reason: 'unregistered_source',
  });
});

test('registry: svelte refusals are named by construct', () => {
  const plan = importSource(
    () => {},
    'svelte',
    '<div style="left:10px; top:20px; width:100px; height:60px">{count}<Card></Card><button on:click={go}></button>{#if ok}<button></button>{/if}</div>',
    'svelte/root',
  );
  const constructs = new Set(plan.refusals.map((r) => r.construct));
  for (const expected of ['expression', 'component:Card', 'directive:on:click', 'block:if']) {
    assert.ok(constructs.has(expected), `svelte refuses ${expected} by name`);
  }
  assert.equal(
    plan.refusals.filter((r) => r.construct === 'block:if').length,
    1,
    'a closed block is refused once and its content is skipped, not emitted',
  );
});

test('registry: vue refusals are named by construct', () => {
  const plan = importSource(
    () => {},
    'vue',
    '<template><div v-if="ok" :style="s">{{name}}<span>text</span></div></template>',
    'vue/root',
  );
  const constructs = new Set(plan.refusals.map((r) => r.construct));
  for (const expected of ['directive:v-if', 'directive::style', 'expression']) {
    assert.ok(constructs.has(expected), `vue refuses ${expected} by name`);
  }
});

test('registry: a refused plan is byte-neutral', () => {
  const appended: string[] = [];
  const plan = importSource(
    (kind, path) => appended.push(`${kind}:${path}`),
    'react',
    '<main><button>text</button></main>',
    'react/root',
  );
  assert.ok(plan.refusals.length > 0, 'the unsupported text is named before append');
  assert.deepEqual(appended, [], 'a refused plan appends zero bytes');
});
