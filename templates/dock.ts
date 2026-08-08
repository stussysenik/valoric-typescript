//! templates/dock.ts — the loop's own surfaces, built through the pipeline
//! it governs (CLAUDE.md §15): the golem dock (proposals as w:golem rows,
//! accept/refuse counts) and the read dock (the read lanes' printed
//! numbers), each emitted through the same grammar gate a human's edit
//! faces. Lineage names rung 7 (golem) and rung 8 (read series).

import { LogEngine } from '../ts/canvas/binding.ts';
import type { Template } from './model.ts';

function dockLog(
  id: string,
  rung: number,
  header: string,
  rows: readonly [string, string, string][],
  footer: string,
): string {
  const engine = new LogEngine();
  const t = 1000;
  const append = (kind: 'mark_open' | 'set' | 'mark_close', path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'golem', kind, path, fields);
  };
  const gesture = (path: string, fields: Readonly<Record<string, number>>): void => {
    append('mark_open', path, {});
    append('set', path, fields);
    append('mark_close', path, {});
  };

  gesture('meta/version', { major: 0, minor: 1, patch: 0 });
  gesture(`meta/template/${id}`, { rung });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff, 'motion:base': 150 });
  gesture(id, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture(`${id}/1`, { tag: 5, x: 24, y: 24, w: 592, h: 48 });
  gesture(`content:${id}/1/${header.replace(/ /g, '%20')}`, { active: 1 });
  rows.forEach(([label, value, path], i) => {
    const row = `${id}/${i + 2}`;
    gesture(row, { tag: 0, x: 24, y: 96 + i * 96, w: 592, h: 64 });
    gesture(`content:${row}/${label.replace(/ /g, '%20')}`, { active: 1 });
    gesture(`content:${row}/${value.replace(/ /g, '%20')}`, { active: 1 });
    if (path.length > 0) gesture(`expr/${id}/${i}`, { kind: 3, value: path.length });
  });
  gesture(`${id}/5`, { tag: 6, x: 24, y: 424, w: 592, h: 32 });
  gesture(`content:${id}/5/${footer.replace(/ /g, '%20')}`, { active: 1 });
  gesture('expr/clock', { kind: 3, value: 0 });

  const log = engine.events();
  engine.free();
  return log;
}

/** The golem dock — the proposal surface (rung 7): proposal rows with
 * accept/refuse counts, the rate the v0.7.0 gate measures. */
export const golemDockTemplate: Template = {
  id: 'golem-dock',
  rung: 7,
  rungName: 'rung-07',
  root: 'golem-dock',
  build: () =>
    dockLog(
      'golem-dock',
      7,
      'Golem proposals',
      [
        ['proposal-a', 'accepted 3', ''],
        ['proposal-b', 'refused 1', ''],
        ['proposal-c', 'pending 2', ''],
      ],
      'rate measured, never implied',
    ),
};

/** The read dock — the read lanes' surface (rung 8): the printed numbers
 * the read series derives (ops, stalls), one row per read. */
export const readDockTemplate: Template = {
  id: 'read-dock',
  rung: 8,
  rungName: 'rung-08',
  root: 'read-dock',
  build: () =>
    dockLog(
      'read-dock',
      8,
      'Read lanes',
      [
        ['timing', '4 ops, 0 stalls', ''],
        ['golem', 'accept 3 - refuse 1', ''],
        ['fold', '129 events - 44 ops', ''],
      ],
      'derived, never estimated',
    ),
};
