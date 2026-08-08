//! templates/list.ts — the data-backed list template, born rung-05 (the data
//! verb).
//!
//! A list: main, header carrying the count the display expression reads, one
//! row per record — each row a content gesture with its label — and a footer.
//! The count is document data (`list/1.stat`), never a caller-supplied
//! number: the display expression renders it through the core's evaluation.
//! Lineage names rung 5.

import { LogEngine, type Kind } from '../ts/canvas/binding.ts';
import type { Template } from './model.ts';

/** The list template's root — the emit root of its tree. */
export const LIST_ROOT = 'list';

function buildList(): string {
  const engine = new LogEngine();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'human', kind, path, fields);
    t += 1;
  };
  const gesture = (path: string, fields: Readonly<Record<string, number>>): void => {
    append('mark_open', path, {});
    append('set', path, fields);
    append('mark_close', path, {});
  };

  gesture('meta/version', { major: 0, minor: 1, patch: 0 });
  gesture('meta/template/list', { rung: 5 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff, 'type:heading': 20 });
  gesture(LIST_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('list/1', { tag: 5, x: 24, y: 24, w: 592, h: 48, stat: 3 });
  gesture('content:list/1/Records', { active: 1 });
  gesture('list/2', { tag: 0, x: 24, y: 88, w: 592, h: 64 });
  gesture('content:list/2/Record%20one', { active: 1 });
  gesture('list/3', { tag: 0, x: 24, y: 176, w: 592, h: 64 });
  gesture('content:list/3/Record%20two', { active: 1 });
  gesture('list/4', { tag: 0, x: 24, y: 264, w: 592, h: 64 });
  gesture('content:list/4/Record%20three', { active: 1 });
  gesture('list/5', { tag: 6, x: 24, y: 424, w: 592, h: 32 });
  gesture('content:list/5/Derived%2C%20never%20estimated', { active: 1 });
  gesture('expr/count', { kind: 1, 'target:list/1.stat': 1 });

  const log = engine.events();
  engine.free();
  return log;
}

/** The list template: data-backed rows, one content gesture per record. */
export const listTemplate: Template = {
  id: 'list',
  rung: 5,
  rungName: 'rung-05',
  root: LIST_ROOT,
  build: buildList,
};
