//! CE-5 gate: the editor verbs a code editor needs — caret + selection,
//! insert-at-caret (multi-line), and tokenization. Undo/redo are NOT a private
//! stack here: they route through the shared `edit.undo`/`edit.redo` command
//! seam (SR-1, wired in CE-2) — the shell owns the document log. This test
//! covers the editor-projection state (caret/selection/insert/tokenize).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { createEditor } from '../../ts/editor/editor.ts';
import { parse, print } from '../../ts/ir/text-form.ts';
import type { App } from '../../ts/ir/toApp.ts';

const SAMPLE: App = {
  v: 0,
  cells: [{ id: 'count', ty: 'int', init: 0 }],
  edges: [],
  clock: null,
  root: {
    id: 'root', style: {}, role: 'none',
    k: { tag: 'NStack', dir: 'v', gap: 'within', kids: [
      { id: 'root/title', pos: 'a0', k: { tag: 'NText', content: 'Hello' }, style: {}, role: 'none' },
    ] },
  },
};

function fresh() {
  return createEditor({ dispatch: () => {}, commit: () => {}, initial: SAMPLE });
}

test('CE-5: caret starts at the end of the initial text', () => {
  const ed = fresh();
  assert.equal(ed.getCaret(), ed.getText().length, 'caret at end on open');
});

test('CE-5: setCaret / setLineCol move the caret and clear selection', () => {
  const ed = fresh();
  ed.setCaret(0);
  assert.equal(ed.getCaret(), 0);
  assert.equal(ed.getSelection(), null, 'setCaret clears selection');
  // line/col round-trips for a known offset
  const text = ed.getText();
  const off = text.indexOf('stack');
  ed.setCaret(off);
  const { line, column } = ed.getLineCol();
  ed.setLineCol(line, column);
  assert.equal(ed.getCaret(), off, 'line/col → offset round-trips');
});

test('CE-5: setSelection tracks a range and places caret at the end', () => {
  const ed = fresh();
  ed.setSelection(0, 5);
  assert.deepEqual(ed.getSelection(), { start: 0, end: 5 });
  assert.equal(ed.getCaret(), 5, 'caret at selection end');
});

test('CE-5: insertText at caret inserts and advances the caret', () => {
  const ed = fresh();
  // Move caret to the start of the text and insert a directive line.
  ed.setCaret(0);
  ed.insertText('@cell n int 7\n');
  const text = ed.getText();
  assert.ok(text.startsWith('@cell n int 7\n'), 'inserted text present');
  assert.equal(ed.getCaret(), '@cell n int 7\n'.length, 'caret advanced past insert');
  // The inserted text parses → a fresh App is committed (cell n present).
  const app = ed.getApp();
  assert.ok(app !== null, 'inserted text parses to an App');
  assert.ok(app!.cells.some(c => c.id === 'n' && c.init === 7), 'inserted cell present');
});

test('CE-5: insertText replaces the selection', () => {
  const ed = fresh();
  // Select the `v` in `stack(v, ...)` and replace it with `h`.
  const text = ed.getText();
  const vIdx = text.indexOf('(v,');
  ed.setSelection(vIdx + 1, vIdx + 2); // the single char 'v'
  ed.insertText('h');
  assert.ok(ed.getText().includes('(h,'), 'selection replaced');
  assert.equal(ed.getSelection(), null, 'selection cleared after insert');
  assert.ok(ed.getApp() !== null, 'edited text still parses');
});

test('CE-5: multi-line insert is supported and caret lands after it', () => {
  const ed = fresh();
  ed.setCaret(0);
  const multi = '@cell a int 1\n@cell b int 2\n';
  ed.insertText(multi);
  assert.equal(ed.getCaret(), multi.length, 'caret after multi-line insert');
  const { line } = ed.getLineCol();
  assert.ok(line >= 1, 'caret advanced at least one line');
});

test('CE-5: setText (undo/redo/open) resets caret and selection', () => {
  const ed = fresh();
  ed.setSelection(0, 4);
  ed.setCaret(2);
  ed.setText(print(SAMPLE));
  assert.equal(ed.getCaret(), ed.getText().length, 'caret reset to end');
  assert.equal(ed.getSelection(), null, 'selection cleared');
});

test('CE-5: caret is clamped to [0, text.length]', () => {
  const ed = fresh();
  ed.setCaret(-5);
  assert.equal(ed.getCaret(), 0, 'clamped at 0');
  ed.setCaret(1e9);
  assert.equal(ed.getCaret(), ed.getText().length, 'clamped at end');
});

test('CE-5: getTokens tokenizes the current text', () => {
  const ed = fresh();
  const toks = ed.getTokens();
  assert.ok(toks.length > 0, 'tokens produced');
  assert.ok(toks.some(t => t.type === 'keyword' && t.type === 'keyword' && t.value === 'stack'),
    'stack keyword tokenized');
  // tokens cover the whole text
  assert.equal(toks[0]!.start, 0);
  assert.equal(toks[toks.length - 1]!.end, ed.getText().length);
});

test('CE-5: insert that breaks the grammar refuses but keeps text + prior App', () => {
  const ed = fresh();
  const before = ed.getApp();
  ed.setText('@version 0\nroot = bogusKind(v, 2)\n');
  assert.ok(ed.getRefusal() !== null, 'broken grammar refuses');
  assert.equal(ed.getApp(), before, 'prior App retained across refused insert');
  assert.ok(ed.getText().includes('bogusKind'), 'user text never dropped');
});
