//! Canonical App → State projection: the runtime fold's flat encoding, the
//! inverse of `toApp`. Extracted from the IR-4 round-trip test so every
//! projection-level test (round-trip, showcase emit) shares ONE definition of
//! the encoding instead of each re-deriving it. `toApp(renderState(app))`
//! reconstructs `app` modulo the version field — the two are mutual inverses
//! over the canonical subset.

import type { App, Cell, ChildEntry, Node } from './toApp.ts';

const TAG_INDEX: Record<string, number> = {
  NStack: 0, NText: 1, NButton: 2, NInput: 3, NEach: 4, NImg: 5, NGrid: 6, NScreen: 7,
};

const GAP_ORDER = ['micro', 'inline', 'within', 'groupPad', 'between', 'sections', 'page'] as const;

/** Deterministic App → State projection (the inverse of `toApp`). */
export function renderState(app: App): Record<string, Record<string, number>> {
  const state: Record<string, Record<string, number>> = {};
  for (const c of app.cells) {
    const cell: Record<string, number> = { ty: c.ty === 'int' ? 1 : c.ty === 'str' ? 2 : 3 };
    if (c.init !== 0) cell['init'] = c.init;
    state[`cell:${c.id}`] = cell;
  }
  // `toApp` sorts cells by id and addresses them by index in that order — mirror
  // it exactly so cell references round-trip (matches projectCounter convention).
  const sortedCells = [...app.cells].toSorted((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const cellIndex = new Map(sortedCells.map((c, i) => [c.id, i]));
  const ci = (id: string) => cellIndex.get(id) ?? 0;
  const emit = (node: Node | ChildEntry): void => {
    const fields: Record<string, number> = {};
    for (const k of ['x', 'y', 'w', 'h', 'left', 'top', 'width', 'height'] as const) {
      const v = (node.style as Record<string, number>)[k];
      if (typeof v === 'number') fields[k] = v;
    }
    fields['kind'] = TAG_INDEX[node.k.tag] ?? 0;
    switch (node.k.tag) {
      case 'NStack':
        fields['dir'] = node.k.dir === 'h' ? 0 : 1;
        fields['gap'] = GAP_ORDER.indexOf(node.k.gap);
        for (const kid of node.k.kids) {
          emit(kid);
          if (kid.k.tag === 'NText') state[`content:${kid.id}/${encodeURIComponent(kid.k.content)}`] = {};
        }
        break;
      case 'NText':
        state[`content:${node.id}/${encodeURIComponent(node.k.content)}`] = {};
        break;
      case 'NButton': {
        const a = node.k.act;
        fields['act'] = a.tag === 'set' ? 0 : a.tag === 'toggle' ? 1 : 2;
        fields['act_cell'] = ci(a.cell);
        state[`content:${node.id}/${encodeURIComponent(node.k.label)}`] = {};
        break;
      }
      case 'NInput':
        fields['cell'] = ci(node.k.cell);
        state[`content:${node.id}/${encodeURIComponent(node.k.placeholder)}`] = {};
        break;
      case 'NEach':
        fields['src'] = ci(node.k.src);
        for (const kid of node.k.kids) {
          emit(kid);
          if (kid.k.tag === 'NText') state[`content:${kid.id}/${encodeURIComponent(kid.k.content)}`] = {};
        }
        break;
      case 'NImg':
        state[`content:${node.id}/${encodeURIComponent(node.k.src)}`] = {};
        state[`content:${node.id}/alt/${encodeURIComponent(node.k.alt)}`] = {};
        break;
      case 'NGrid':
        fields['cols'] = [2, 3, 4, 6].indexOf(node.k.cols);
        fields['gap'] = GAP_ORDER.indexOf(node.k.gap);
        for (const kid of node.k.kids) {
          emit(kid);
          if (kid.k.tag === 'NText') state[`content:${kid.id}/${encodeURIComponent(kid.k.content)}`] = {};
        }
        break;
      case 'NScreen':
        fields['at'] = ci(node.k.at);
        for (const kid of node.k.kids) {
          emit(kid);
          if (kid.k.tag === 'NText') state[`content:${kid.id}/${encodeURIComponent(kid.k.content)}`] = {};
        }
        break;
    }
    state[node.id] = fields;
  };
  emit(app.root);
  if (app.clock !== null) state['expr/clock'] = { kind: 3 };
  return state;
}

export type { Cell };
