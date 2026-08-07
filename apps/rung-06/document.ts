//! apps/rung-06/document.ts — the one multi-surface document (openspec/
//! changes/rung-06, spec §1), built through the point verb's typed surface.
//!
//! One root, two leaf boxes, integer geometry only — the smallest document
//! that proves the surface leg of the product claim: the same folded state
//! emits to react + svelte + vue, and an emitted leaf re-imports to the same
//! document events. No new grammar, no new event kind: ordinary gestures on
//! the v0.1.0 log (`rung06_one_document` — there is exactly one log, and the
//! rung test refuses any second one by name).

import { LogEngine, type Kind } from '../../ts/canvas/binding.ts';

/** The rung's one document root. */
export const ROOT = 'rung06';

/** The two leaf boxes — integer geometry, document data only. */
export const LEAVES = [
  { path: 'rung06/0', tag: 1, x: 8, y: 8, w: 120, h: 48 },
  { path: 'rung06/1', tag: 1, x: 8, y: 72, w: 120, h: 32 },
] as const;

/** The one document as canonical log events: root + two leaves, every node a
 * gesture through the point verb (mark_open / set / mark_close, w:"human"). */
export function buildMultiSurfaceLog(): string {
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

  gesture(ROOT, { tag: 0, x: 0, y: 0, w: 320, h: 240 });
  for (const leaf of LEAVES) {
    gesture(leaf.path, { tag: leaf.tag, x: leaf.x, y: leaf.y, w: leaf.w, h: leaf.h });
  }

  const log = engine.events();
  engine.free();
  return log;
}
