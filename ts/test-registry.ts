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

const PINNED_IDS = ['react', 'flutter', 'svelte', 'vue', 'next', 'python', 'haxe'] as const;

function listRsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}/${entry.name}`;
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
  assert.deepEqual(implemented.map((e) => e.id), ['react', 'flutter'], 'only react and flutter emit today');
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
  const files = [...listRsFiles('core/src'), ...listRsFiles('core/tests')];
  assert.ok(files.length > 0, 'core sources exist to audit');
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8').toLowerCase();
    for (const needle of BLIND_NEEDLES) {
      assert.equal(new RegExp(`\\b${needle}\\b`).test(content), false, `${file} contains forbidden needle '${needle}'`);
    }
  }
});

test('registry: import dispatch plans through the entry importer and refuses the unregistered by name', () => {
  const appended: string[] = [];
  const plan = importSource(
    (kind, path, fields) => appended.push(`${kind}:${path}:${Object.keys(fields).join(',')}`),
    'react',
    '<main><button></button></main>',
    'react/root',
  );
  assert.deepEqual(plan.refusals, [], 'a supported source imports with zero refusals');
  assert.ok(plan.events.length > 0, 'the plan writes document events');
  assert.ok(appended.length > 0, 'the plan was appended through the sink');

  const refused = importSource(
    () => assert.fail('nothing appends for an unregistered source'),
    'svelte',
    '<script></script>',
    'svelte/root',
  );
  assert.equal(refused.events.length, 0, 'unregistered source writes no events');
  assert.deepEqual(refused.refusals[0], {
    path: 'svelte/root',
    construct: 'svelte',
    reason: 'unregistered_source',
  });
});
