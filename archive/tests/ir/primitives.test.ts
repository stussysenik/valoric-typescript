//! ir/primitives gate: the primitive vocabulary composes into a valid `App`,
//! and the constructive enumerations (the positive space) are exhaustive —
//! every `KindName` is in `KINDS`, every `SpaceRank` in `SPACE_RANKS`, etc.
//! The types make invalid states unrepresentable; these tests prove the
//! vocabulary is total over the canonical set (nothing missing, nothing extra).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  type App, type Cell, type ChildEntry, type Cols, type Dir, type FnName,
  type Node, type NodeKind, type Role, type SlotName, type SpaceRank, type Ty,
  COLS_VALUES, DIRS, FNS, KINDS, ROLES, SLOTS, SPACE_RANKS, TYS,
} from '../../ts/ir/primitives.ts';

// A minimal valid leaf. Every node variant bottoms out here or in a stack.
function text(id: string, content: string): Node {
  return { id, k: { tag: 'NText', content }, style: {}, role: 'none' };
}

// ---------------------------------------------------------------------------
// 1. Composition: every canonical kind builds a Node without coercion.
// ---------------------------------------------------------------------------

test('NStack composes with nested kids', () => {
  const kid: ChildEntry = { id: 'a', pos: 'a0', k: text('a', 'hi').k, style: { x: 0, y: 0, w: 10, h: 10 }, role: 'body' };
  const stack: Node = {
    id: 'root',
    k: { tag: 'NStack', dir: 'v', gap: 'within', kids: [kid] },
    style: {},
    role: 'none',
  };
  assert.equal(stack.k.tag, 'NStack');
  if (stack.k.tag === 'NStack') {
    assert.equal(stack.k.dir, 'v');
    assert.equal(stack.k.gap, 'within');
    assert.equal(stack.k.kids.length, 1);
  }
});

test('NButton carries an action', () => {
  const btn: NodeKind = { tag: 'NButton', label: '+1', act: { tag: 'incr', cell: 'c' } };
  assert.equal(btn.tag, 'NButton');
  if (btn.tag === 'NButton') assert.equal(btn.act.tag, 'incr');
});

test('NInput, NImg, NGrid, NScreen, NEach compose', () => {
  const input: NodeKind = { tag: 'NInput', cell: 'c', placeholder: 'name' };
  const img: NodeKind = { tag: 'NImg', src: '/x.png', alt: 'x' };
  const grid: NodeKind = { tag: 'NGrid', cols: 3, gap: 'between', kids: [] };
  const screen: NodeKind = { tag: 'NScreen', at: 'home', kids: [] };
  const each: NodeKind = { tag: 'NEach', src: 'items', kids: [] };
  assert.equal(input.tag, 'NInput');
  assert.equal(img.tag, 'NImg');
  assert.equal(grid.tag, 'NGrid');
  assert.equal(screen.tag, 'NScreen');
  assert.equal(each.tag, 'NEach');
  if (grid.tag === 'NGrid') assert.equal(grid.cols, 3);
});

// ---------------------------------------------------------------------------
// 2. A full App composes from the primitives alone.
// ---------------------------------------------------------------------------

test('a complete App is expressible with no extra primitives', () => {
  const cell: Cell = { id: 'c', ty: 'int', init: 0 };
  const root: Node = {
    id: 'root',
    k: { tag: 'NStack', dir: 'h', gap: 'groupPad', kids: [
      { id: 'title', pos: 'a0', k: { tag: 'NText', content: 'Hello' }, style: {}, role: 'head' },
      { id: 'btn', pos: 'a1', k: { tag: 'NButton', label: 'Go', act: { tag: 'toggle', cell: 'c' } }, style: { w: 80, h: 32 }, role: 'none' },
    ] },
    style: { x: 0, y: 0, w: 320, h: 240 },
    role: 'none',
  };
  const app: App = { v: 1, cells: [cell], edges: [], root, clock: null };
  assert.equal(app.root.k.tag, 'NStack');
  assert.equal(app.cells.length, 1);
  assert.equal(app.cells[0]!.ty, 'int');
});

// ---------------------------------------------------------------------------
// 3. Constructive enumerations are exhaustive (positive space, no gaps).
// ---------------------------------------------------------------------------

test('KINDS covers every NodeKind tag', () => {
  const tags = new Set<string>(['NStack', 'NText', 'NButton', 'NInput', 'NEach', 'NImg', 'NGrid', 'NScreen']);
  assert.equal(KINDS.length, tags.size);
  for (const k of KINDS) assert.ok(tags.has(k), `KINDS missing ${k}`);
});

test('SPACE_RANKS is the seven-step scale in order', () => {
  assert.deepEqual(SPACE_RANKS, ['micro', 'inline', 'within', 'groupPad', 'between', 'sections', 'page']);
});

test('COLS_VALUES is exactly the representable column counts', () => {
  const seen = new Set<Cols>(COLS_VALUES);
  assert.equal(seen.size, 4);
  for (const c of [2, 3, 4, 6] as Cols[]) assert.ok(seen.has(c));
});

test('TYS, DIRS, ROLES, FNS, SLOTS are exhaustive', () => {
  assert.equal(TYS.length, 3);
  assert.equal(DIRS.length, 2);
  assert.equal(ROLES.length, 9);
  assert.equal(FNS.length, 6);
  assert.equal(SLOTS.length, 2);
  // Every member satisfies its scalar type (constructive: no out-of-band value).
  for (const t of TYS) assert.ok(['int', 'str', 'bool'].includes(t));
  for (const d of DIRS) assert.ok(d === 'h' || d === 'v');
});

// ---------------------------------------------------------------------------
// 4. Scalar-type exhaustiveness (compile-time guard, mirrored at runtime).
// ---------------------------------------------------------------------------

// These functions are never called; they exist so a regression that adds a
// variant to a scalar type without updating its enumeration fails to compile.
export function tyTotal(_: Ty): string {
  // exhaustive switch — TS errors if a Ty variant is missing
  switch (_) { case 'int': case 'str': case 'bool': return _; }
}
export function dirTotal(_: Dir): string {
  switch (_) { case 'h': case 'v': return _; }
}
export function colsTotal(_: Cols): number {
  switch (_) { case 2: case 3: case 4: case 6: return _; }
}
export function roleTotal(_: Role): string {
  switch (_) { case 'head': case 'sub': case 'body': case 'note': case 'nav': case 'item': case 'media': case 'val': case 'none': return _; }
}
export function fnTotal(_: FnName): string {
  switch (_) { case 'id': case 'upper': case 'showInt': case 'showBool': case 'readInt': case 'count': return _; }
}
export function slotTotal(_: SlotName): string {
  switch (_) { case 'text': case 'label': return _; }
}
export function spaceRankTotal(_: SpaceRank): string {
  switch (_) { case 'micro': case 'inline': case 'within': case 'groupPad': case 'between': case 'sections': case 'page': return _; }
}
