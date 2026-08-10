//! IR-4 gate: round-trip parity. For every fixture App, `toApp(renderState(app))`
//! reconstructs an App equal to the input modulo the version field. `renderState`
//! is the runtime fold's projection to flat State (kept in this test file per the
//! spec), so the two projections are mutual inverses over the canonical subset.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { toApp, type App, type Cell, type ChildEntry } from '../../ts/ir/toApp.ts';
import { renderState } from '../../ts/ir/render-state.ts';

// `toApp` assigns kids the sequential positions a0, a1, … ('a' + POS_DIGITS[i]),
// so the fixture must use the same scheme for the round-trip to be equal.
const POS_DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const posOf = (i: number): string => `a${POS_DIGITS[i]}`;
const kid = (id: string, k: Node['k'], i: number): ChildEntry => ({ id, pos: posOf(i), k, style: {}, role: 'none' });
const textNode = (id: string, content: string): Node => ({ id, style: {}, role: 'none', k: { tag: 'NText', content } });

const fixtureApp: App = {
  v: 0,
  cells: [{ id: 'count', ty: 'int', init: 0 } satisfies Cell, { id: 'name', ty: 'str', init: 0 } satisfies Cell],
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
      // `toApp` reads children in sorted-key (alphabetical path) order, so the
      // fixture must list them in that same order for the round-trip to hold
      // (the State encoding does not carry an independent child-order column).
      kids: [
        kid('root/btn', { tag: 'NButton', label: '+1', act: { tag: 'incr', cell: 'count' } }, 0),
        kid('root/field', { tag: 'NInput', cell: 'name', placeholder: 'your name' }, 1),
        kid('root/grid', { tag: 'NGrid', cols: 3, gap: 'groupPad', kids: [kid('root/grid/0', { tag: 'NText', content: 'a' }, 0), kid('root/grid/1', { tag: 'NText', content: 'b' }, 1)] }, 2),
        kid('root/img', { tag: 'NImg', src: 'logo.png', alt: 'logo' }, 3),
        kid('root/list', { tag: 'NEach', src: 'count', kids: [kid('root/list/0', { tag: 'NText', content: 'row' }, 0)] }, 4),
        kid('root/router', { tag: 'NScreen', at: 'name', kids: [kid('root/router/home', { tag: 'NText', content: 'home' }, 0)] }, 5),
        kid('root/title', { tag: 'NText', content: 'Hello' }, 6),
      ],
    },
  },
};

test('IR-4: toApp(reconstruct(renderState(app))) equals app modulo v', () => {
  const state = renderState(fixtureApp);
  const back = toApp(state);
  assert.ok(!(back instanceof Error), 'round-trip must not refuse');
  const { v: _v1, ...a } = fixtureApp;
  const { v: _v2, ...b } = back as App;
  void _v1;
  void _v2;
  assert.deepEqual(b, a);
});

test('IR-4: single NText root round-trips', () => {
  const app: App = {
    v: 0, cells: [], edges: [], clock: null,
    root: textNode('page', 'solo'),
  };
  const back = toApp(renderState(app));
  assert.ok(!(back instanceof Error));
  const { v: _v1, ...a } = app;
  const { v: _v2, ...b } = back as App;
  void _v1;
  void _v2;
  assert.deepEqual(b, a);
});
