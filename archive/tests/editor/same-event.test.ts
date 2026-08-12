//! CE-3 gate: the editor's commit is a DOCUMENT EVENT on the shared log — the
//! same mark_open/set/mark_close path a canvas gesture takes — not a private
//! App mutation and not a second document model (`edit_not_document_event`,
//! spec/code-editor CE-3).
//!
//! The editor is a projection (CE-2): it holds only text and commits a parsed
//! `App` through an injected callback. That callback is wired here (as the
//! shell would wire it) to the App→ops bridge, which diffs the prior committed
//! `App` against the next one and journals the delta through `journalOp`. We then
//! assert the resulting log FOLDS to the state the committed App encodes, and
//! that only the three event kinds a canvas gesture emits ever reach the log.
//!
//! Red-first: before the bridge exists there is no way onto the shared seam, so
//! this test cannot pass. With the bridge, the editor's commit is observable as
//! document events and reconstructs through the one canonical fold.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { LogEngine, foldEvents } from '../../ts/index.ts';
import { journalOp } from '../../ts/journal.ts';
import { toApp } from '../../ts/ir/toApp.ts';
import { renderState } from '../../ts/ir/render-state.ts';
import { diffApps } from '../../ts/editor/app-to-ops.ts';
import { createEditor } from '../../ts/editor/editor.ts';
import { parse, print } from '../../ts/ir/text-form.ts';
import type { App } from '../../ts/ir/toApp.ts';

const POS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const posOf = (i: number): string => `a${POS[i]}`;
const kid = (id: string, k: App['root']['k'], i: number) => ({ id, pos: posOf(i), k, style: {}, role: 'none' as const });

//! The text form is positional (`0=`, `1=`, …): `print` drops the hand-authored
//! node ids and `parse` reassigns fresh `node:N` ones. The editor commits the
//! parsed App, so EVERY app that flows through the log — the seed and the
//! expected values — must live in the `node:N` id space. `committed(a)` is the
//! editor's view of `a`: parse(print(a)). The bridge is correct; the test must
//! not mix id spaces.
const committed = (a: App): App => {
  const p = parse(print(a));
  if (p instanceof Error || 'rule' in p) throw new Error('fixture does not round-trip');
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
      kid('root/btn', { tag: 'NButton', label: '+1', act: { tag: 'incr', cell: 'count' } }, 0),
      kid('root/title', { tag: 'NText', content: 'Hello' }, 1),
    ] },
  },
});

/** Wire the editor's commit onto a shared log through the bridge, tracking the
 *  prior committed App so each commit is an incremental document delta. The log
 *  is seeded from the editor's own view of `initial` (CE-2: the editor never
 *  re-commits the open document). */
function wireEditor(initial: App) {
  const log = new LogEngine();
  const view = committed(initial);
  journalOp(log, 'human', diffApps(null, view));
  let current: App = view;

  const ed = createEditor({
    dispatch: () => {},
    commit: (app: App) => {
      journalOp(log, 'human', diffApps(current, app));
      current = app;
    },
    initial,
  });
  return { log, ed, get current() { return current; } };
}

test('CE-3: editor commit lands through the shared journalOp seam as document events', () => {
  const { log, ed } = wireEditor(appA);
  const withInsert = committed({
    ...appA,
    root: { ...appA.root, k: { ...appA.root.k, kids: [
      ...appA.root.k.kids,
      kid('root/sub', { tag: 'NText', content: 'World' }, 2),
    ] } },
  });
  ed.setText(print(withInsert));

  // The commit reached the log as real document events: the inserted node's
  // path is present and carries its structure. (The raw fold is NOT compared
  // to renderState here — by design, `fold` drops empty-field paths, so the
  // bridge carries content paths on a witness marker `{v:1}` that the fold
  // keeps; renderState emits those paths as `{}`. The two are meant to differ
  // by that marker. The honest "the log encodes the App" check is
  // reconstruction through toApp, which ignores the marker — asserted below.)
  const state = foldEvents(log.events());
  // Kids live on `k.kids` (the node is `{id, k:{...,kids}}`), and after the
  // text-form round-trip the inserted kid is positional `root/2`.
  const insertedPath = `${withInsert.root.k.kids[2]!.id}`;
  assert.equal(typeof state[insertedPath]?.['kind'], 'number', 'inserted node path present');
  const back = toApp(state);
  assert.ok(!(back instanceof Error), 'folded editor log must not refuse');
  const { v: _v1, ...a } = withInsert;
  const { v: _v2, ...b } = back as App;
  void _v1; void _v2;
  assert.deepEqual(b, a, 'toApp(fold(editor log)) == committed App (one document)');
  log.free();
});

test('CE-3: only the three canvas-gesture event kinds reach the log (same path)', () => {
  const { log, ed } = wireEditor(appA);
  ed.setText(print(committed({
    ...appA,
    root: { ...appA.root, style: { ...appA.root.style, x: 99 } },
  })));
  const events = log.events().trim().split('\n').map(l => JSON.parse(l));
  for (const ev of events) {
    assert.ok(['mark_open', 'set', 'mark_close'].includes(ev.kind),
      `editor commit emits only canvas-gesture kinds (got ${ev.kind})`);
  }
  log.free();
});

test('CE-3: editor log and canvas log of the same App fold to one state (parity)', () => {
  // The canvas path: build the target App directly through the bridge on a
  // fresh log (a gesture never touches the editor). The editor path: drive
  // the identical App through the text form. Both must fold to the SAME state
  // — one document, one fold, no second model. This is the CE-3 parity claim.
  const target = committed({
    ...appA,
    root: { ...appA.root, k: { ...appA.root.k, kids: [
      ...appA.root.k.kids,
      kid('root/sub', { tag: 'NText', content: 'World' }, 2),
    ] } },
  });
  const canvas = new LogEngine();
  journalOp(canvas, 'human', diffApps(null, target));
  const viaCanvas = foldEvents(canvas.events());

  const { log: edLog, ed } = wireEditor(appA);
  ed.setText(print(target));
  const viaEditor = foldEvents(edLog.events());

  assert.deepEqual(viaEditor, viaCanvas, 'editor and canvas logs fold to the same state (one document)');
  canvas.free();
  edLog.free();
});

test('CE-3: prop-set in the editor == the equivalent canvas gesture delta', () => {
  // The editor edits STRUCTURE through the text form (dir/gap/kids), not canvas
  // geometry — `x`/`y` have no textual representation and `parse` drops style,
  // so a geometry change would never round-trip through the editor. `dir` is a
  // real structural prop the text form carries (`stack(v,…)` → `stack(h,…)`),
  // so flipping v→h is an honest editor edit that reconstructs through the fold.
  const { log, ed } = wireEditor(appA);
  const moved = committed({ ...appA, root: { ...appA.root, k: { ...appA.root.k, dir: 'h' } } });
  const rootPath = moved.root.id;
  ed.setText(print(moved));
  const viaEditor = foldEvents(log.events())[rootPath]?.['dir'];
  log.free();
  const canvas = new LogEngine();
  journalOp(canvas, 'human', diffApps(null, appA));
  const op = diffApps(appA, moved);
  const fwdForRoot = op.fwd[rootPath];
  // `dir`: h=0, v=1. appA is `v` (1), moved is `h` (0) → delta {dir:0}.
  assert.deepEqual(fwdForRoot, { dir: 0 }, 'editor prop-set delta == canvas dir-set delta');
  journalOp(canvas, 'human', op);
  assert.equal(foldEvents(canvas.events())[rootPath]?.['dir'], viaEditor, 'both paths fold to the same dir');
  canvas.free();
});

test('CE-3: remove in the editor reconstructs through the fold', () => {
  const { log, ed } = wireEditor(appA);
  const bigger = committed({
    ...appA,
    root: { ...appA.root, k: { ...appA.root.k, kids: [
      ...appA.root.k.kids,
      kid('root/sub', { tag: 'NText', content: 'World' }, 2),
    ] } },
  });
  ed.setText(print(bigger));
  assert.equal((ed.getApp() ?? appA).root.k.kids.length, 3, 'add observed');
  ed.setText(print(appA));
  const back = toApp(foldEvents(log.events()));
  assert.ok(!(back instanceof Error));
  const { v: _v1, ...a } = appA;
  const { v: _v2, ...b } = back as App;
  void _v1; void _v2;
  assert.deepEqual(b, a, 'add-then-remove reconstructs the original through the shared fold');
  log.free();
});

test('CE-3: editor never re-commits the open document (CE-2 invariant holds through the seam)', () => {
  const log = new LogEngine();
  let commits = 0;
  const ed = createEditor({
    dispatch: () => {},
    commit: () => { commits++; },
    initial: appA,
  });
  assert.equal(commits, 0, 'editor does not commit the open document on construction');
  ed.undo(); ed.redo();
  assert.equal(commits, 0, 'undo/redo do not commit');
  log.free();
});

test('CE-3: refused parse does not reach the log (invalid work is refused, never journaled)', () => {
  const log = new LogEngine();
  let commits = 0;
  const ed = createEditor({
    dispatch: () => {},
    commit: () => { commits++; },
    initial: appA,
  });
  ed.setText('@version 0\nroot = bogusKind(v, 2)\n');
  assert.equal(commits, 0, 'a refused parse never commits (never reaches the log)');
  assert.ok(ed.getRefusal() !== null, 'refusal is surfaced');
  log.free();
});
