//! The rung-03 hero document (openspec/changes/rung-03): one moving element,
//! one timeline (trigger `at`, duration, curve within 0..=3), one `expr/clock`
//! expression driving the eased value. Built through the typed surface only:
//! the clock gesture carries `kind: 3` (T23) and the timeline is one typed
//! motion op journaled as one gesture through ts/motion/index.ts.

import { LogEngine } from '../../ts/canvas/binding.ts';
import { journalOp } from '../../ts/journal.ts';
import { createMotionOp } from '../../ts/motion/index.ts';

/** The hero's root node — the emit root the surface mounts. */
export const HERO_ROOT = 'react/root';

/** The moving element: a styled box child of the root. */
export const HERO_NODE = `${HERO_ROOT}/hero`;

/** The one timeline: one typed motion on the box's x field, curve 3
 * (ease-in-out), trigger at 100 ms, 600 ms duration, 80 -> 520 px. */
export const HERO_MOTION = {
  target: `${HERO_NODE}.x`,
  start: 80,
  end: 520,
  duration: 600,
  at: 100,
  curve: 3,
} as const;

/** The typed motion path the seam spells (createMotionPath). */
export const HERO_MOTION_PATH = `motion:${HERO_MOTION.target}`;

/** The hero document as a canonical log: box gesture, clock gesture with
 * kind: 3, then the typed motion gesture. Folds grammar-valid. */
export function heroEvents(): string {
  const log = new LogEngine();
  const t = 1000;
  log.append(t, 'human', 'mark_open', HERO_ROOT, {});
  log.append(t, 'human', 'set', HERO_ROOT, { tag: 0 });
  log.append(t, 'human', 'mark_close', HERO_ROOT, {});
  log.append(t, 'human', 'mark_open', HERO_NODE, {});
  log.append(t, 'human', 'set', HERO_NODE, { tag: 0, x: HERO_MOTION.start, y: 160, w: 120, h: 120 });
  log.append(t, 'human', 'mark_close', HERO_NODE, {});
  log.append(t, 'human', 'mark_open', 'expr/clock', {});
  log.append(t, 'human', 'set', 'expr/clock', { kind: 3, value: 0 });
  log.append(t, 'human', 'mark_close', 'expr/clock', {});
  journalOp(log, 'human', createMotionOp(
    HERO_MOTION.target,
    HERO_MOTION.start,
    HERO_MOTION.end,
    HERO_MOTION.duration,
    HERO_MOTION.at,
    HERO_MOTION.curve,
  ));
  const doc = log.events();
  log.free();
  return doc;
}
