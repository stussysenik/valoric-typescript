//! IR-1 / IR-2 gate: the State → App converter maps every canonical construct
//! or refuses by name, and never invents a node kind (unknown kind →
//! `projection_unknown_kind`, not a coerced NStack).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { RefusalError, type State } from '../../ts/index.ts';
import { toApp, type App } from '../../ts/ir/toApp.ts';

function isRefusal(app: App | RefusalError, rule?: string): app is RefusalError {
  const ok = app instanceof RefusalError;
  return rule === undefined ? ok : ok && app.refusal.rule === rule;
}

function assertApp(app: App | RefusalError): App {
  if (app instanceof RefusalError) {
    assert.fail(`unexpected refusal: ${app.refusal.rule}`);
  }
  return app;
}

test('IR-1: NStack root with nested kids', () => {
  const state: State = {
    'cell:c': { ty: 1, init: 0 },
    'root': { kind: 0, x: 0, y: 0, w: 100, h: 100, dir: 1, gap: 2 },
    'root/0': { kind: 1 },
    'content:root/0/hello': {},
    'root/1': { kind: 1 },
    'content:root/1/world': {},
  };
  const app = assertApp(toApp(state));
  const root = app.root.k;
  assert.equal(root.tag, 'NStack');
  if (root.tag === 'NStack') {
    assert.equal(root.dir, 'v');
    assert.equal(root.gap, 'within');
    assert.equal(root.kids.length, 2);
    assert.equal(root.kids[0]!.k.tag, 'NText');
    if (root.kids[0]!.k.tag === 'NText') assert.equal(root.kids[0]!.k.content, 'hello');
  }
});

test('IR-1: NText from content (inferred)', () => {
  // A bare path with no node fields is not a node record, so content alone is
  // not a document — provide a node marker so the text lands on it.
  const state: State = { 'n': { tag: 1 }, 'content:n/some text': {} };
  const app = assertApp(toApp(state));
  assert.equal(app.root.k.tag, 'NText');
  if (app.root.k.tag === 'NText') assert.equal(app.root.k.content, 'some text');
});

test('IR-1: NButton with incr action', () => {
  const state: State = {
    'cell:c': { ty: 1, init: 5 },
    'btn': { kind: 2, act: 2, act_cell: 0 },
    'content:btn/+1': {},
  };
  const app = assertApp(toApp(state));
  const k = app.root.k;
  assert.equal(k.tag, 'NButton');
  if (k.tag === 'NButton') {
    assert.equal(k.label, '+1');
    assert.deepEqual(k.act, { tag: 'incr', cell: 'c' });
  }
  assert.equal(app.cells.length, 1);
  assert.deepEqual(app.cells[0]!, { id: 'c', ty: 'int', init: 5 });
});

test('IR-1: NInput bound to a cell', () => {
  const state: State = { 'cell:name': { ty: 2, init: 0 }, 'field': { kind: 3, cell: 0 } };
  const app = assertApp(toApp(state));
  const k = app.root.k;
  assert.equal(k.tag, 'NInput');
  if (k.tag === 'NInput') assert.equal(k.cell, 'name');
});

test('IR-1: NEach bound to a src cell', () => {
  const state: State = {
    'cell:items': { ty: 1, init: 0 },
    'list': { kind: 4, src: 0 },
    'list/0': { kind: 1 },
    'content:list/0/row': {},
  };
  const app = assertApp(toApp(state));
  const k = app.root.k;
  assert.equal(k.tag, 'NEach');
  if (k.tag === 'NEach') assert.equal(k.src, 'items');
});

test('IR-1: NImg with src/alt', () => {
  const state: State = { 'img': { kind: 5 }, 'content:img/pic.png': {}, 'content:img/alt/A photo': {} };
  const app = assertApp(toApp(state));
  const k = app.root.k;
  assert.equal(k.tag, 'NImg');
  if (k.tag === 'NImg') {
    assert.equal(k.src, 'pic.png');
    assert.equal(k.alt, 'A photo');
  }
});

test('IR-1: NGrid with cols and gap', () => {
  const state: State = {
    'grid': { kind: 6, cols: 2, gap: 3 },
    'grid/0': { tag: 1 },
    'grid/1': { tag: 1 },
  };
  const app = assertApp(toApp(state));
  const k = app.root.k;
  assert.equal(k.tag, 'NGrid');
  if (k.tag === 'NGrid') {
    assert.equal(k.cols, 4);
    assert.equal(k.gap, 'groupPad');
    assert.equal(k.kids.length, 2);
  }
});

test('IR-1: NScreen with at cell', () => {
  const state: State = {
    'cell:route': { ty: 2, init: 0 },
    'router': { kind: 7, at: 0 },
    'router/home': { kind: 1 },
    'content:router/home/home': {},
  };
  const app = assertApp(toApp(state));
  const k = app.root.k;
  assert.equal(k.tag, 'NScreen');
  if (k.tag === 'NScreen') assert.equal(k.at, 'route');
});

test('IR-1: clock from expr/clock', () => {
  const state: State = { 'expr/clock': { kind: 3 }, 'n': { tag: 1 } };
  const app = assertApp(toApp(state));
  assert.equal(app.clock, 'clock');
});

test('IR-1: wire edge becomes EdgeData', () => {
  const state: State = {
    'cell:c': { ty: 1, init: 0 },
    'btn': { tag: 2 },
    'wire:btn.x->c.y': { active: 1 },
  };
  const app = assertApp(toApp(state));
  assert.equal(app.edges.length, 1);
  assert.equal(app.edges[0]!.src, 'btn.x');
  assert.equal(app.edges[0]!.dst, 'c.y');
});

test('IR-1: projectCounter-style dst edge', () => {
  const state: State = {
    'root': { tag: 0 },
    'cell:a': { ty: 1, init: 0 },
    'cell:b': { ty: 1, init: 0 },
    'e': { dst: 1, src: 0, fn: 2, slot: 0 },
  };
  const app = assertApp(toApp(state));
  assert.equal(app.edges.length, 1);
  assert.deepEqual(app.edges[0]!, { src: 'a', fn: 'showInt', dst: 'b', slot: 'text' });
});

test('IR-1: nested stacks three deep', () => {
  const state: State = {
    'a': { kind: 0, dir: 0, gap: 0 },
    'a/b': { kind: 0, dir: 1, gap: 1 },
    'a/b/c': { kind: 1 },
    'content:a/b/c/deep': {},
  };
  const app = assertApp(toApp(state));
  const a = app.root.k;
  assert.equal(a.tag, 'NStack');
  if (a.tag === 'NStack') {
    const b = a.kids[0]!.k;
    assert.equal(b.tag, 'NStack');
    if (b.tag === 'NStack') {
      const c = b.kids[0]!.k;
      assert.equal(c.tag, 'NText');
      if (c.tag === 'NText') assert.equal(c.content, 'deep');
    }
  }
});

test('IR-2: unknown kind code refuses, does not coerce', () => {
  const state: State = { 'n': { kind: 99 } };
  const app = toApp(state);
  assert.ok(isRefusal(app, 'projection_unknown_kind'), 'expected projection_unknown_kind');
});

test('IR-2: malformed wire path refuses by name, not a crash', () => {
  const state: State = { 'wire:nodash': { active: 1 } };
  const app = toApp(state);
  assert.ok(isRefusal(app, 'projection:malformed_path'), 'expected projection:malformed_path');
});

test('IR-2: unknown ty code refuses', () => {
  const state: State = { 'cell:x': { ty: 42 } };
  const app = toApp(state);
  assert.ok(isRefusal(app, 'projection:unknown_code'), 'expected projection:unknown_code');
});

test('IR-2: unknown act code refuses', () => {
  const state: State = { 'cell:c': { ty: 1, init: 0 }, 'btn': { kind: 2, act: 7, act_cell: 0 } };
  const app = toApp(state);
  assert.ok(isRefusal(app, 'projection:unknown_code'), 'expected projection:unknown_code for act');
});
