//! templates/hero-01/document.ts — the first template (openspec/changes/
//! templates, specs/template/spec.md): a GATED DOCUMENT, born from the
//! rung-10 landing shape (derivation law §12 — nothing is born from
//! nothing). The derivation chain rides in the document itself
//! (`meta/derives/rung-10`); the page tree — nav, hero, three feature
//! cards, a stats row, a footer — one wire, one layout constraint, and two
//! motion tokens from the closed easing set are ordinary document data.
//! The log is built with a fixed clock — deterministic bytes, twice. The
//! gate that makes the depth claim mechanical lives in templates/gate.ts;
//! this module only holds the document.

import { LogEngine, foldEvents } from '../../ts/canvas/binding.ts';
import type { State } from '../../ts/index.ts';

/** The template's root — the closed namespace of this document. */
export const ROOT = 'templates/hero-01';

/** The derivation chain: this template derives from the rung-10 landing
 * document (its component tree, constraint, and copy rhythm). */
export const DERIVES_PATH = 'meta/derives/rung-10';

/** The layout constraint (the rung-10 shape): the hero clamps between the
 * narrow and the wide projection. */
export const LAYOUT_PATH = `layout:${ROOT}/hero`;

/** One wire (the rung-02 verb): the action's click drives the title's
 * display field — endpoints on existing fields, not a self wire. */
export const WIRE_PATH = `wire:${ROOT}/action.click->${ROOT}/title.value`;

/** Two motion tokens from the closed easing set (curve 1 = ease_in): the
 * hero's y and the title's y enter after the clock's zero. The motions
 * target FIELDS on existing nodes (the grammar's motion_target law). */
export const MOTION_PATHS = [`motion:${ROOT}/hero.y`, `motion:${ROOT}/title.y`] as const;

/** The hero page tree: every node under the root is one component on emit
 * (the emitter's per-node contract). The template is substantial by
 * construction — multi-section, 24 nodes — the depth proxy's first
 * instance. */
export const NODES = [
  [ROOT, { tag: 0 }],
  [`${ROOT}/nav`, { tag: 5 }],
  [`${ROOT}/logo`, { tag: 0, x: 16, y: 8, w: 120, h: 32 }],
  [`${ROOT}/hero`, { tag: 4, x: 0, y: 0, w: 560, h: 120 }],
  [`${ROOT}/title`, { tag: 0, x: 64, y: 32, w: 560, h: 48, value: 0 }],
  [`${ROOT}/body`, { tag: 0, x: 64, y: 88, w: 560, h: 72 }],
  [`${ROOT}/action`, { tag: 2, x: 64, y: 176, w: 180, h: 48, click: 0 }],
  [`${ROOT}/tagline`, { tag: 0, x: 64, y: 240, w: 420, h: 32 }],
  [`${ROOT}/features`, { tag: 3, x: 0, y: 280, w: 640, h: 160 }],
  [`${ROOT}/card/0`, { tag: 0, x: 16, y: 16, w: 192, h: 120 }],
  [`${ROOT}/card/0/title`, { tag: 0, x: 16, y: 16, w: 160, h: 24 }],
  [`${ROOT}/card/0/body`, { tag: 0, x: 16, y: 44, w: 160, h: 56 }],
  [`${ROOT}/card/1`, { tag: 0, x: 224, y: 16, w: 192, h: 120 }],
  [`${ROOT}/card/1/title`, { tag: 0, x: 16, y: 16, w: 160, h: 24 }],
  [`${ROOT}/card/1/body`, { tag: 0, x: 16, y: 44, w: 160, h: 56 }],
  [`${ROOT}/card/2`, { tag: 0, x: 432, y: 16, w: 192, h: 120 }],
  [`${ROOT}/card/2/title`, { tag: 0, x: 16, y: 16, w: 160, h: 24 }],
  [`${ROOT}/card/2/body`, { tag: 0, x: 16, y: 44, w: 160, h: 56 }],
  [`${ROOT}/stats`, { tag: 3, x: 0, y: 456, w: 640, h: 96 }],
  [`${ROOT}/stat/0`, { tag: 0, x: 16, y: 16, w: 192, h: 56 }],
  [`${ROOT}/stat/1`, { tag: 0, x: 224, y: 16, w: 192, h: 56 }],
  [`${ROOT}/stat/2`, { tag: 0, x: 432, y: 16, w: 192, h: 56 }],
  [`${ROOT}/footer`, { tag: 6, x: 0, y: 560, w: 640, h: 64 }],
  [`${ROOT}/note`, { tag: 0, x: 16, y: 20, w: 608, h: 24 }],
  [DERIVES_PATH, { tag: 0 }],
] as const;

/** The template as canonical log bytes: ONE gesture, fixed clock — the same
 * bytes every time (deterministic: identical build -> identical log). */
export function buildHeroTemplate(): { readonly log: string; readonly state: State } {
  const engine = new LogEngine();
  engine.append(0, 'human', 'mark_open', 'doc', {});
  for (const [path, fields] of NODES) {
    engine.append(0, 'human', 'set', path, fields);
  }
  engine.append(0, 'human', 'set', LAYOUT_PATH, { min_w: 280, max_w: 560, inset_l: 16, inset_r: 16 });
  engine.append(0, 'human', 'set', WIRE_PATH, { active: 1 });
  for (const motion of MOTION_PATHS) {
    engine.append(0, 'human', 'set', motion, { active: 1, start: 0, end: 120, duration: 400, curve: 1 });
  }
  engine.append(0, 'human', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();
  return { log, state: foldEvents(log) };
}
