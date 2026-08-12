//! CE-4 gate: parse diagnostics. A mutation that breaks the grammar surfaces
//! the refusal INLINE at the offending line with the rule name; the last
//! parseable `App` is retained; the user's text is NEVER dropped (spec/
//! code-editor CE-4).
//!
//! The editor is a projection (CE-2): it holds only text and re-parses on every
//! change. The parser records `declLine` per header line (text-form.ts), so a
//! refusal names the exact line that declared the bad node. The editor derives a
//! structured diagnostic a view can render inline — `{line, rule, message}` —
//! and keeps both the prior App and the raw text so the user can recover.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { createEditor } from '../../ts/editor/editor.ts';
import { parse, print } from '../../ts/ir/text-form.ts';
import type { App } from '../../ts/ir/toApp.ts';

const committed = (a: App): App => {
  const p = parse(print(a));
  if ('rule' in p) throw new Error('fixture does not round-trip');
  return p;
};

const appA: App = committed({
  v: 0,
  cells: [{ id: 'count', ty: 'int', init: 0 }],
  edges: [],
  clock: null,
  root: {
    id: 'root', style: { x: 0, y: 0, w: 320, h: 480 }, role: 'none',
    k: { tag: 'NStack', dir: 'v', gap: 'within', kids: [
      { id: 'root/btn', pos: 'a0', k: { tag: 'NButton', label: '+1', act: { tag: 'incr', cell: 'count' } }, style: {}, role: 'none' },
      { id: 'root/title', pos: 'a1', k: { tag: 'NText', content: 'Hello' }, style: {}, role: 'none' },
    ] },
  },
});

test('CE-4: a clean parse surfaces no diagnostic', () => {
  const ed = createEditor({ dispatch: () => {}, commit: () => {}, initial: appA });
  assert.equal(ed.getDiagnostics(), null, 'valid text → no diagnostic');
  assert.ok(ed.getApp() !== null, 'valid text → an App');
});

test('CE-4: a grammar-broken mutation surfaces the refusal at the offending line', () => {
  const ed = createEditor({ dispatch: () => {}, commit: () => {}, initial: appA });
  const prior = ed.getApp();
  assert.ok(prior !== null, 'seed parses');

  // Mutate the `text("Hello")` leaf line into an unknown kind. Find that line
  // rather than hard-coding an index, so the assertion proves the refusal's
  // line matches the ACTUAL mutated line (whatever it is).
  const lines = print(appA).split('\n');
  const brokenIdx = lines.findIndex(l => l.includes('text("Hello")'));
  assert.ok(brokenIdx >= 0, 'sanity: the text-leaf line exists');
  lines[brokenIdx] = lines[brokenIdx]!.replace('text("Hello")', 'bogusKind(x)');
  const broken = lines.join('\n');

  ed.setText(broken);

  const d = ed.getDiagnostics();
  assert.ok(d !== null, 'broken grammar surfaces a diagnostic');
  assert.equal(d!.line, brokenIdx + 1, 'refusal names the 1-based offending line');
  assert.equal(d!.rule, 'editor_parse', 'refusal carries the rule name');
  assert.ok(d!.message.length > 0, 'refusal carries a message');

  // Retention: the last parseable App is kept, never dropped.
  assert.equal(ed.getApp(), prior, 'refused parse retains the last valid App');
  // The user's text is never silently dropped.
  assert.equal(ed.getText(), broken, 'refused parse keeps the text');
});

test('CE-4: editor recovers when the line is fixed (diagnostic clears, fresh App)', () => {
  const ed = createEditor({ dispatch: () => {}, commit: () => {}, initial: appA });
  const lines = print(appA).split('\n');
  const idx = lines.findIndex(l => l.includes('text("Hello")'));
  lines[idx] = lines[idx]!.replace('text("Hello")', 'bogusKind(x)');
  ed.setText(lines.join('\n'));
  assert.ok(ed.getDiagnostics() !== null, 'broken → diagnostic');

  ed.setText(print(appA));
  assert.equal(ed.getDiagnostics(), null, 'fixed line clears the diagnostic');
  assert.ok(ed.getApp() !== null, 'fixed line parses to a fresh App');
});
