//! CE-6 gate: editor↔canvas parity. Open the same project in both verbs, edit
//! in either, and the other reflects it live — same fold, SR-1 (spec/code-editor
//! CE-6). The two verbs share ONE log; the canvas reads `fold(log)` every frame
//! and the editor commits a parsed `App` through the bridge (`diffApps` →
//! `journalOp`), which expands to the same mark_open/set/mark_close events a
//! `Gesture` appends. Both paths land on one LogEngine and fold to one state.
//! No browser: parity is a property of the shared document seam, not the face.
//!
//! The text form (`ir/text-form.ts`) encodes structure + content, not pixel
//! position — `print` drops `style.x/y`. So a pixel *move* is authored on the
//! canvas (the pointer verb) and reflected into the editor's view of the
//! document; a structural *add* is authored in the editor and reflected into
//! the canvas fold. CE-6 proves both directions on one shared log:
//!   (a) editor → canvas: an editor structural edit commits through the bridge
//!       onto the shared log; folding it (what the canvas reads) reflects it.
//!   (b) canvas → editor: a gesture move appends onto the shared log; an editor
//!       seeded from the folded document re-prints the moved position.
//!   (c) SR-1: an editor edit and a gesture on ONE log fold to one consistent
//!       document — two verbs, one fold.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { LogEngine, foldEvents } from '../../ts/index.ts';
import { journalOp } from '../../ts/journal.ts';
import { toApp } from '../../ts/ir/toApp.ts';
import { renderState } from '../../ts/ir/render-state.ts';
import { diffApps } from '../../ts/editor/app-to-ops.ts';
import { createEditor } from '../../ts/editor/editor.ts';
import { parse, print } from '../../ts/ir/text-form.ts';
import { Gesture } from '../../ts/canvas/gesture.ts';
import type { App } from '../../ts/ir/toApp.ts';

// The text form is positional: `print` drops hand-authored ids and `parse`
// reassigns fresh `node:N` ones. The editor commits the parsed App, so every
// expected value must live in the `node:N` id space — `committed(a)` is the
// editor's view of `a`.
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
      { id: 'root/title', pos: 'a0', k: { tag: 'NText', content: 'Hello' }, style: {}, role: 'none' },
    ] },
  },
});

/** Seed a log from an App through the bridge (full rebuild, prev===null). */
function seed(log: LogEngine, app: App) {
  journalOp(log, 'human', diffApps(null, committed(app)));
}

/** Append sink wired to a LogEngine (the shell wires the gesture the same way). */
function sink(log: LogEngine) {
  return (kind: 'mark_open' | 'set' | 'mark_close', path: string, fields: Readonly<Record<string, number>>) => {
    log.append(0, 'human', kind, path, fields);
  };
}

test('CE-6: editor structural edit lands on the shared log; the canvas fold reflects it (editor -> canvas)', () => {
  const log = new LogEngine();
  seed(log, appA);
  // Editor verb: add a second text node (structural — expressible in the text form).
  const withChild = committed({
    ...appA,
    root: { ...appA.root, k: { ...appA.root.k, kids: [
      ...appA.root.k.kids,
      { id: 'root/sub', pos: 'a1', k: { tag: 'NText', content: 'World' }, style: {}, role: 'none' },
    ] } },
  });

  let current: App = committed(appA);
  const ed = createEditor({
    dispatch: () => {},
    commit: (app: App) => { journalOp(log, 'human', diffApps(current, app)); current = app; },
    initial: appA,
  });
  ed.setText(print(withChild));

  // The canvas reads fold(log) every frame. The new node's path + kind must be
  // present and the reconstructed App must carry the added child.
  const app = toApp(foldEvents(log.events()));
  assert.ok(!(app instanceof Error), 'editor fold must not refuse');
  assert.equal(app.root.k.kids.length, 2, 'canvas fold reflects the added node');
  assert.equal(app.root.k.kids[1]!.k.tag, 'NText', 'added node kind');
  log.free();
});

test('CE-6: gesture move lands on the shared log; an editor seeded from the fold re-prints it (canvas -> editor)', () => {
  const log = new LogEngine();
  seed(log, appA);
  const path = appA.root.k.kids[0]!.id;

  // Canvas verb: a move-drag gesture on the title node to (100, 50). The
  // Gesture is a pure, DOM-free state machine; `move` takes (x, y) and uses the
  // stored path from `down`. close is a no-op here — the events are already on
  // the log, and fold does not need coalescing.
  const gesture = new Gesture(sink(log), (x, y) => ({ x, y }), () => {});
  gesture.down(path, 100, 50);
  gesture.move(100, 50);
  gesture.up();

  // The canvas fold is the document. The editor re-prints from it: seed a fresh
  // editor on the folded App and assert the moved position survives.
  const app = toApp(foldEvents(log.events()));
  assert.ok(!(app instanceof Error), 'canvas fold must not refuse');
  assert.equal(app.root.k.kids[0]!.style.x, 100, 'fold carries gesture move: x');
  assert.equal(app.root.k.kids[0]!.style.y, 50, 'fold carries gesture move: y');
  const ed = createEditor({ dispatch: () => {}, commit: () => {}, initial: app });
  const reparsed = ed.getApp();
  assert.ok(reparsed !== null, 'editor re-parses the canvas fold');
  assert.equal(reparsed!.root.k.kids[0]!.style.x, 100, 'editor re-prints canvas move: x');
  assert.equal(reparsed!.root.k.kids[0]!.style.y, 50, 'editor re-prints canvas move: y');
  log.free();
});

test('CE-6: an editor edit and a gesture on ONE log fold to one document (same fold, SR-1)', () => {
  const log = new LogEngine();
  seed(log, appA);
  const path = appA.root.k.kids[0]!.id;

  // Canvas verb first: move the title to (100, 50).
  const gesture = new Gesture(sink(log), (x, y) => ({ x, y }), () => {});
  gesture.down(path, 100, 50);
  gesture.move(100, 50);
  gesture.up();

  // Editor verb second: add a second child on top of the moved document.
  const withChild = committed({
    ...appA,
    root: { ...appA.root, k: { ...appA.root.k, kids: [
      ...appA.root.k.kids,
      { id: 'root/sub', pos: 'a1', k: { tag: 'NText', content: 'World' }, style: {}, role: 'none' },
    ] } },
  });
  let current: App = toApp(foldEvents(log.events())) as App;
  const ed = createEditor({
    dispatch: () => {},
    commit: (app: App) => journalOp(log, 'human', diffApps(current, app)),
    initial: current,
  });
  ed.setText(print(withChild));

  // One fold, after both verbs: the gesture's move AND the editor's add hold.
  const app = toApp(foldEvents(log.events()));
  assert.ok(!(app instanceof Error), 'combined fold must not refuse');
  assert.equal(app.root.k.kids.length, 2, 'editor add survived alongside the gesture');
  assert.equal(app.root.k.kids[0]!.style.x, 100, 'gesture move survived the editor commit');
  assert.equal(app.root.k.kids[0]!.style.y, 50, 'gesture move survived the editor commit');
  // And the bridge never emitted a non-gesture event kind onto the shared seam.
  const kinds = new Set(log.events().trim().split('\n').map(l => JSON.parse(l).kind));
  for (const k of kinds) assert.ok(['mark_open', 'set', 'mark_close'].includes(k), `only gesture kinds (got ${k})`);
  log.free();
});

test('CE-6: the canvas fold is a pure function of the shared log (gesture fold == bridge fold)', () => {
  // The document is the fold of the log, independent of which verb wrote it.
  // A gesture move and the equivalent bridge-emitted field set fold to the same
  // position on the touched path.
  const logG = new LogEngine();
  seed(logG, appA);
  const path = appA.root.k.kids[0]!.id;
  const g = new Gesture(sink(logG), (x, y) => ({ x, y }), () => {});
  g.down(path, 100, 50); g.move(100, 50); g.up();

  // Equivalent mutation through the bridge: move the node in App-space, diff,
  // journal — the bridge emits the same {x,y} field set a gesture writes.
  // Style is set DIRECTLY on the committed App (the `node:N` id space): the text
  // form does not serialize style, so we cannot round-trip it through
  // `print`/`parse`; `renderState` reads `style` off the App object directly.
  const movedE: App = {
    ...committed(appA),
    root: { ...committed(appA).root, k: { ...committed(appA).root.k, kids: [
      { ...committed(appA).root.k.kids[0]!, style: { x: 100, y: 50 } },
    ] } },
  };
  const logE = new LogEngine();
  seed(logE, appA);
  journalOp(logE, 'human', diffApps(committed(appA), movedE));

  const sg = foldEvents(logG.events());
  const se = foldEvents(logE.events());
  assert.equal(se[path]?.['x'], 100, 'bridge fold x');
  assert.equal(sg[path]?.['x'], 100, 'gesture fold x');
  assert.equal(se[path]?.['y'], 50, 'bridge fold y');
  assert.equal(sg[path]?.['y'], 50, 'gesture fold y');
  logG.free();
  logE.free();
});
