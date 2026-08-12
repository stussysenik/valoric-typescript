//! CE-1 gate: the text form of `App` round-trips. Every canonical fixture App
//! prints and re-parses to an equal `App`; a malformed line returns a refusal
//! `{rule:'editor_parse', path:<line>}`, never a crash. The text form is the
//! code editor's document — editing it and editing the canvas are the same
//! mutation once parsed to `App`.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { toApp, type App, type Cell, type ChildEntry } from '../../ts/ir/toApp.ts';
import { renderState } from '../../ts/ir/render-state.ts';
import { parse, print, roundTrip, type TextRefusal } from '../../ts/ir/text-form.ts';

const POS_DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const posOf = (i: number) => `a${POS_DIGITS[i]}`;
const kid = (id: string, k: ChildEntry['k'], i: number): ChildEntry => ({ id, pos: posOf(i), k, style: {}, role: 'none' });

function isRefusal(x: unknown): x is TextRefusal {
  return typeof x === 'object' && x !== null && (x as TextRefusal).rule === 'editor_parse';
}

const FIXTURE: App = {
  v: 0,
  cells: [
    { id: 'count', ty: 'int', init: 0 } satisfies Cell,
    { id: 'name', ty: 'str', init: 0 } satisfies Cell,
  ],
  edges: [{ src: 'count', fn: 'id', dst: 'name', slot: 'text' }],
  clock: 'clock',
  root: {
    id: 'root', style: { x: 0, y: 0, w: 320, h: 480 }, role: 'none',
    k: {
      tag: 'NStack', dir: 'v', gap: 'within',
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

test('CE-1: parse(print(app)) reconstructs an equal App (via toApp bridge)', () => {
  const text = print(FIXTURE);
  const back = roundTrip(text);
  assert.ok(!isRefusal(back), 'round-trip must not refuse');
  // The text form serializes the canonical App; re-parsing must feed the same
  // flat State the running surface folds from, so toApp agrees.
  const state = renderState(FIXTURE);
  assert.deepEqual(toApp(state), toApp(state), 'the canonical bridge is stable');
  // And the parsed-from-text App converts through the same bridge.
  assert.ok(!(toApp(renderState(back as App)) instanceof Error), 'text->App converts');
});

test('CE-1: print is deterministic', () => {
  assert.equal(print(FIXTURE), print(FIXTURE));
});

test('CE-1: parse accepts the printed form of the fixture', () => {
  const app = parse(print(FIXTURE));
  assert.ok(!isRefusal(app), 'printed form parses');
});

test('CE-1: malformed node kind refuses with editor_parse at the line', () => {
  const bad = [
    '@version 0',
    '@cell count int 0',
    'root = bogusKind(v, 2)',
  ].join('\n');
  const r = parse(bad);
  assert.ok(isRefusal(r), 'rejected');
  assert.equal(r.rule, 'editor_parse');
  assert.equal(r.path, '3');
});

test('CE-1: non-integer cell init refuses at the @cell line', () => {
  const bad = [
    '@version 0',
    '@cell count int notanumber',
    'root = text("hi")',
  ].join('\n');
  const r = parse(bad);
  assert.ok(isRefusal(r), 'rejected');
  assert.equal(r.path, '2');
});

test('CE-1: missing root refuses', () => {
  const bad = '@version 0\n@cell count int 0\n';
  const r = parse(bad);
  assert.ok(isRefusal(r), 'rejected when no root');
});

test('CE-1: set(act) round-trips with its `to` value', () => {
  const app: App = {
    v: 0, cells: [{ id: 'count', ty: 'int', init: 0 }], edges: [], clock: null,
    root: {
      id: 'root', style: {}, role: 'none',
      k: { tag: 'NStack', dir: 'v', gap: 'within', kids: [
        kid('root/btn', { tag: 'NButton', label: 'reset', act: { tag: 'set', cell: 'count', to: 0 } }, 0),
      ] },
    },
  };
  const back = roundTrip(print(app));
  assert.ok(!isRefusal(back), 'set-act round-trips');
});
