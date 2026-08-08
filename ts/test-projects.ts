//! ts/test-projects.ts — the project-store seam gate (ts/projects.ts). The
//! store's own contract: "A corrupt list reads as empty — the project list is
//! chrome, not the document; a corrupt list must not crash the app" — and the
//! shell's boot path calls list() unguarded (shell.ts:2423), so a corrupt
//! `valoric:projects` key must read as [] , NEVER throw a raw SyntaxError
//! (the sweep-9 FINDING-1 class: an unnamed throw escaping a boot-adjacent
//! boundary). The gate pins the contract and the behaviors a fix must not
//! regress: fresh store, create/rename/remove over the list, the per-project
//! doc key, and last-open memory.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { projectStore, PROJECTS_KEY, LAST_KEY, DOC_PREFIX, newId, type ProjectStore } from './projects.ts';

function storage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}

function seeded(): { readonly store: ProjectStore; readonly backing: ReturnType<typeof storage> } {
  const backing = storage();
  const store = projectStore(backing);
  store.create('one');
  store.create('two');
  return { store, backing };
}

test('projects: a corrupt list key reads as EMPTY, never a raw SyntaxError (the shell boot path)', () => {
  const backing = storage();
  backing.setItem(PROJECTS_KEY, '{not json!!');
  const store = projectStore(backing);
  assert.deepEqual(store.list(), [], 'a corrupt list reads as empty — the app keeps booting');
  const created = store.create('after-corruption');
  assert.deepEqual(store.list(), [created], 'the store still writes after a corrupt read');
});

test('projects: a non-array list key also reads as empty', () => {
  const backing = storage();
  backing.setItem(PROJECTS_KEY, '{"not":"an array"}');
  assert.deepEqual(projectStore(backing).list(), []);
});

test('projects: create/rename/remove keep the list a separate record, one key per project', () => {
  const { store, backing } = seeded();
  const [first, second] = store.list();
  assert.equal(store.list().length, 2, 'two projects');
  store.rename(first!.id, 'renamed');
  assert.deepEqual(store.list().map((p) => p.name), ['renamed', second!.name], 'rename lands in place');
  store.remember(first!.id);
  store.remove(first!.id);
  assert.deepEqual(store.list().map((p) => p.id), [second!.id], 'remove drops the row');
  assert.equal(backing.getItem(`${DOC_PREFIX}${first!.id}`), null, 'a removed project leaves no log behind');
  assert.equal(backing.getItem(LAST_KEY), '', 'last-open is cleared when it names the removed project');
});

test('projects: last-open is remembered across opens', () => {
  const { store } = seeded();
  const first = store.list()[0]!;
  assert.equal(store.lastOpen(), null, 'nothing open yet');
  store.remember(first.id);
  assert.equal(store.lastOpen(), first.id, 'the last-open id is remembered');
});

test('projects: ids are readable and unique at the MVP scale', () => {
  const a = newId();
  const b = newId();
  assert.match(a, /^p-[0-9a-z]+-[0-9a-z]+$/, 'time base + short random tail');
  assert.notEqual(a, b);
});
