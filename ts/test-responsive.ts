import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { renderResponsiveScene } from './layout/responsive.ts';
import type { State } from './index.ts';
import { emitReactFiles } from './adapters/react/emit.ts';
import { emitFlutterFiles } from './adapters/flutter/emit.ts';

const state: State = {
  'box/card': { x: 700, y: 24, w: 420, h: 240 },
  'layout:box/card': { min_w: 280, max_w: 720, inset_l: 16, inset_r: 16 },
};

test('responsive layout uses one constraint record at phone, tablet, and desktop widths', () => {
  const phone = renderResponsiveScene(state, 320);
  const tablet = renderResponsiveScene(state, 768);
  const desktop = renderResponsiveScene(state, 1440);

  assert.equal(phone.kind, 'ok');
  assert.equal(tablet.kind, 'ok');
  assert.equal(desktop.kind, 'ok');
  assert.deepEqual(phone.scene.boxes[0], { path: 'box/card', x: 16, y: 24, w: 288, h: 240 });
  assert.deepEqual(tablet.scene.boxes[0], { path: 'box/card', x: 332, y: 24, w: 420, h: 240 });
  assert.deepEqual(desktop.scene.boxes[0], { path: 'box/card', x: 700, y: 24, w: 420, h: 240 });
});

test('unsatisfiable responsive constraints return a named refusal instead of clipping', () => {
  const result = renderResponsiveScene({
    'box/card': { x: 0, y: 0, w: 100, h: 100 },
    'layout:box/card': { min_w: 300, inset_l: 20, inset_r: 20 },
  }, 320);

  assert.deepEqual(result, {
    kind: 'refusal',
    refusal: { rule: 'layout_constraint_unsatisfiable', path: 'layout:box/card' },
  });
});

test('orphan responsive constraints refuse instead of being silently ignored', () => {
  const result = renderResponsiveScene({
    'box/card': { x: 0, y: 0, w: 100, h: 100 },
    'layout:box/missing': { min_w: 100 },
  }, 320);

  assert.deepEqual(result, {
    kind: 'refusal',
    refusal: { rule: 'layout_constraint_malformed', path: 'layout:box/missing' },
  });
});

test('unknown responsive fields refuse instead of disappearing from the projection', () => {
  const result = renderResponsiveScene({
    'box/card': { x: 0, y: 0, w: 100, h: 100 },
    'layout:box/card': { min_w: 100, gap: 8 },
  }, 320);

  assert.deepEqual(result, {
    kind: 'refusal',
    refusal: { rule: 'layout_constraint_malformed', path: 'layout:box/card' },
  });
});

test('the same canonical state resolves identically for target adapters', () => {
  const react = renderResponsiveScene(state, 768);
  const flutter = renderResponsiveScene(state, 768);
  assert.deepEqual(react, flutter);
});

test('target adapters project the same constraint vocabulary', () => {
  const react = emitReactFiles(state, 'box/card')[0]?.body ?? '';
  const flutter = emitFlutterFiles(state, 'box/card')[0]?.body ?? '';
  assert.match(react, /minWidth: 280/);
  assert.match(react, /maxWidth: 720/);
  assert.match(react, /marginLeft: 16/);
  assert.match(flutter, /minWidth: 280\.0/);
  assert.match(flutter, /maxWidth: 720\.0/);
});
