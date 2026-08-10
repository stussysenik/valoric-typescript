//! GS-3 gate (offline core): a canonical App — exercising every node kind the
//! showcase brief claims (NStack, NEach, NInput, NButton, NScreen, NGrid, NImg,
//! NText) — flows through the emit pipeline to non-empty React source files.
//! This is the deterministic seam of GS-3; the live Cerebras run (GS-2) and the
//! browser console sweep (the other half of GS-3) are wired on top of it.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { toApp, type App, type Cell, type ChildEntry } from '../../ts/ir/toApp.ts';
import { renderState } from '../../ts/ir/render-state.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';

const POS_DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const posOf = (i: number): ChildEntry['pos'] => `a${POS_DIGITS[i]}` as ChildEntry['pos'];
const kid = (id: string, k: ChildEntry['k'], i: number): ChildEntry => ({
  id, pos: posOf(i), k, style: {}, role: 'none',
});

const SHOWCASE_APP: App = {
  v: 0,
  cells: [
    { id: 'count', ty: 'int', init: 0 } satisfies Cell,
    { id: 'name', ty: 'str', init: 0 } satisfies Cell,
  ],
  edges: [],
  clock: 'clock',
  root: {
    id: 'root',
    style: { x: 0, y: 0, w: 320, h: 480 },
    role: 'none',
    k: {
      tag: 'NStack',
      dir: 'v',
      gap: 'within',
      kids: [
        kid('root/btn', { tag: 'NButton', label: '+1', act: { tag: 'incr', cell: 'count' } }, 0),
        kid('root/field', { tag: 'NInput', cell: 'name', placeholder: 'new task' }, 1),
        kid('root/grid', { tag: 'NGrid', cols: 3, gap: 'groupPad', kids: [
          kid('root/grid/0', { tag: 'NText', content: 'a' }, 0),
          kid('root/grid/1', { tag: 'NText', content: 'b' }, 1),
        ] }, 2),
        kid('root/img', { tag: 'NImg', src: 'logo.png', alt: 'logo' }, 3),
        kid('root/list', { tag: 'NEach', src: 'count', kids: [kid('root/list/0', { tag: 'NText', content: 'row' }, 0)] }, 4),
        kid('root/router', { tag: 'NScreen', at: 'name', kids: [kid('root/router/home', { tag: 'NText', content: 'home' }, 0)] }, 5),
        kid('root/title', { tag: 'NText', content: 'Task board' }, 6),
      ],
    },
  },
};

test('GS-3: emitReactFiles converts a canonical App to React source', () => {
  const state = renderState(SHOWCASE_APP);
  const app = toApp(state);
  assert.ok(!(app instanceof Error), 'showcase App converts through toApp');
  const files = emitReactFiles(state, 'showcase-out');
  assert.ok(files.length > 0, 'emits ≥1 source file');
  for (const f of files) {
    assert.ok(f.path.length > 0, 'file has a path');
    assert.ok(f.body.length > 0, `${f.path} has a body`);
    assert.ok(!f.body.includes('undefined'), `${f.path} contains no literal undefined`);
  }
  // The root component file is emitted for the root NStack.
  assert.ok(files.some((f) => f.path.includes('root')), 'emits a root component file');
});
