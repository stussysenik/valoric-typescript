//! templates/motion-showcase.ts — the motion-showcase template, born rung-03
//! (motion verb).
//!
//! One moving element, one timeline, one `expr/clock` driving the eased value
//! — the rung-03 document's vocabulary as a reusable showcase: root, header,
//! the moving box, a label, a footer, and the typed motion gesture journaled
//! through ts/motion. Lineage names rung 3.

import { LogEngine } from '../ts/canvas/binding.ts';
import { journalOp } from '../ts/journal.ts';
import { createMotionOp } from '../ts/motion/index.ts';
import type { Template } from './model.ts';

/** The motion-showcase template's root. */
export const MOTION_SHOWCASE_ROOT = 'motion-showcase';

/** The moving element's field path — the motion's target. */
export const MOTION_SHOWCASE_TARGET = 'motion-showcase/2.x';

function buildMotionShowcase(): string {
  const engine = new LogEngine();
  const t = 1000;
  const append = (kind: 'mark_open' | 'set' | 'mark_close', path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'human', kind, path, fields);
  };
  const gesture = (path: string, fields: Readonly<Record<string, number>>): void => {
    append('mark_open', path, {});
    append('set', path, fields);
    append('mark_close', path, {});
  };

  gesture('meta/version', { major: 0, minor: 1, patch: 0 });
  gesture('meta/template/motion-showcase', { rung: 3 });
  gesture('theme:active', { active: 0, 'color:bg': 0x0e0e10, 'color:accent': 0x5c7cff, 'motion:base': 150 });
  gesture(MOTION_SHOWCASE_ROOT, { tag: 4, x: 0, y: 0, w: 640, h: 480 });
  gesture('motion-showcase/1', { tag: 5, x: 24, y: 24, w: 592, h: 64 });
  gesture('motion-showcase/2', { tag: 0, x: 80, y: 160, w: 120, h: 120 });
  gesture('motion-showcase/3', { tag: 1, x: 24, y: 320, w: 280, h: 24 });
  gesture('content:motion-showcase/3/Motion%20Showcase', { active: 1 });
  gesture('motion-showcase/4', { tag: 6, x: 24, y: 392, w: 592, h: 64 });
  gesture('expr/clock', { kind: 3, value: 0 });
  journalOp(engine, 'human', createMotionOp(MOTION_SHOWCASE_TARGET, 80, 520, 600, 100, 3));

  const log = engine.events();
  engine.free();
  return log;
}

/** The motion-showcase template: motion-derived, clock-driven, one timeline. */
export const motionShowcaseTemplate: Template = {
  id: 'motion-showcase',
  rung: 3,
  rungName: 'rung-03',
  root: MOTION_SHOWCASE_ROOT,
  build: buildMotionShowcase,
};
