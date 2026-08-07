//! The shell's named view states (design-system task 4.1/4.2, lane 01's DS4
//! slice): hover, selected, dragging, pressed, disabled are one closed set,
//! they live in `view_state` — shell-side transient UI intention, never a
//! document field — and folded rendering is a pure function of the document,
//! needing no view state at all.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { VIEW_STATES, isViewState, type ViewState } from './view-state.ts';
import { renderScene } from '../canvas/render.ts';
import { foldEvents, initWasm } from '../canvas/binding.ts';

test('view states: the closed set is exactly the five named states', () => {
  assert.deepEqual(VIEW_STATES, ['hover', 'selected', 'dragging', 'pressed', 'disabled']);
  assert.equal(new Set(VIEW_STATES).size, VIEW_STATES.length, 'names are unique');
  for (const name of VIEW_STATES) {
    assert.ok(isViewState(name), `${name} is a view state`);
  }
  assert.ok(!isViewState('value'), 'a document field is not a view state');
  assert.ok(!isViewState('kind'), 'a document field is not a view state');
  assert.ok(!isViewState('view_state'), 'the namespace itself is not a state');
});

test('view states are typed: the union is the five names', () => {
  const s: ViewState = 'selected';
  const all: readonly ViewState[] = VIEW_STATES;
  assert.ok(all.includes(s));
});

test('gate: no view-state name is ever journaled to the log', () => {
  const src = fs.readFileSync('ts/workspace/shell.ts', 'utf8');
  const lines = src.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    if (!/\.append\(|journalOp\(/.test(line)) continue;
    const quoted = line.match(/'([^']*)'/g) ?? [];
    for (const q of quoted) {
      const word = q.slice(1, -1);
      assert.ok(
        !isViewState(word) && !word.startsWith('view_state'),
        `line ${i + 1} journals a view state by name: ${word}`,
      );
    }
  }
});

test('teardown: folded rendering needs no view state — the scene is a pure read of the document', async () => {
  await initWasm();
  const log = [
    { seq: 0, t: 1000, w: 'import', kind: 'mark_open', payload: { path: 'box/card', fields: {} } },
    { seq: 1, t: 1000, w: 'import', kind: 'set', payload: { path: 'box/card', fields: { x: 0, y: 0, w: 100, h: 100 } } },
    { seq: 2, t: 1000, w: 'import', kind: 'mark_close', payload: { path: 'box/card', fields: {} } },
  ];
  const ndjson = log.map((e) => JSON.stringify(e)).join('\n') + '\n';
  const state = foldEvents(ndjson);
  const first = renderScene(state);
  const second = renderScene(state);
  assert.deepEqual(first, second, 'the same document renders the same scene twice');
  assert.ok(first.boxes.length > 0, 'the scene carries the document box');
});
