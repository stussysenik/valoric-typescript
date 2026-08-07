//! apps/rung-02/document.ts — the counter-card document, built through the
//! typed surface (openspec/changes/rung-02, spec §1).
//!
//! One button wired to one count: `wire:<button.hit>-><count.count>` with
//! `active: 1`. The display is an expression ref over `count` (`expr/display`,
//! kind 1) and the click's effect is pinned arithmetic (`expr/click`, kind 2:
//! add(count, 1)) — the runtime journals `count + 1` through the core's
//! evaluation, never a TS-side arithmetic claim. No new grammar: the document
//! is ordinary events on the v0.4.0 log.

import { LogEngine, type Kind } from '../../ts/canvas/binding.ts';

/** The counter card's address book — the typed contract document.ts builds
 * and runtime.ts reads. Paths, not values: every value read goes through
 * `fold(events)` at runtime. */
export const DOC = {
  root: 'rung02',
  button: 'rung02/1',
  buttonHit: 'rung02/1.hit',
  count: 'rung02/2',
  countField: 'rung02/2.count',
  display: 'expr/display',
  click: 'expr/click',
  wire: 'wire:rung02/1.hit->rung02/2.count',
} as const;

/** The counter-card document as canonical log events: root, button, count
 * node, display ref, click arithmetic, and the wire — every node a gesture. */
export function buildCounterLog(): string {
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

  gesture(DOC.root, { tag: 0 });
  gesture(DOC.button, { tag: 2, x: 16, y: 16, w: 160, h: 48, hit: 0 });
  gesture(DOC.count, { tag: 1, x: 16, y: 80, w: 160, h: 48, count: 0 });
  gesture(DOC.display, { kind: 1, 'target:rung02/2.count': 1 });
  // The click arithmetic is ONE gesture: a Call and its slots coalesce into
  // one op, so the DAG commits the whole subtree or none of it.
  append('mark_open', DOC.click, {});
  append('set', DOC.click, { kind: 2, op: 0 });
  append('set', 'expr/click/0', { kind: 1, 'target:rung02/2.count': 1 });
  append('set', 'expr/click/1', { kind: 0, value: 1 });
  append('mark_close', DOC.click, {});
  gesture(DOC.wire, { active: 1 });

  const log = engine.events();
  engine.free();
  return log;
}
