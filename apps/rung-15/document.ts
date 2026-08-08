//! apps/rung-15/document.ts — the venue-15 storefront document
//! (openspec/changes/venues, specs/commerce/spec.md §1). A blank log folds,
//! when the venue's document builds, to one root (`rung15`) and a rendered
//! storefront: products (pricing as integer cents, stock), a shelf (layout),
//! and one motion token from the closed easing set — the rendered site's
//! animations are a read of the document's motion tokens, never a
//! simulation. The pack law rides in the document: the project version lives
//! at `meta/version` as {major, minor, patch}, the same path apps/rung-10
//! journals — no caller ever spells it. The storefront is ordinary document
//! data: one gesture, mark_open..mark_close, the same verbs a point-verb
//! edit uses. A construct the renderer cannot express — a node kind outside
//! product/shelf under the root, or a motion curve outside the closed set —
//! is refused by name (`venue15_unrenderable_construct`) with zero bytes.

import type { LogEngine, Refusal } from '../../ts/canvas/binding.ts';
import { VERSION_PATH } from '../../ts/publish.ts';

/** The venue root, the storefront's nodes, and the closed construct set. */
export const ROOT = 'rung15';
export const PRODUCT_1 = `${ROOT}/product/1`;
export const PRODUCT_2 = `${ROOT}/product/2`;
export const SHELF_0 = `${ROOT}/shelf/0`;
export const MOTION_0 = `motion:${SHELF_0}.x`;

/** The closed easing set (grammar law): 0 linear, 1 ease_in, 2 ease_out,
 * 3 ease_in_out. A motion token with any other curve is a construct the
 * renderer cannot express. */
export const CLOSED_CURVES = [0, 1, 2, 3] as const;

export const CURVE_NAMES: Readonly<Record<number, string>> = {
  0: 'linear',
  1: 'ease-in',
  2: 'ease-out',
  3: 'ease-in-out',
};

/** The closed kind set under the root: products (tag 1) and shelves (tag 2).
 * Any other kind segment is a construct the renderer cannot express. */
export const KINDS = ['product', 'shelf'] as const;

/** The storefront gate over the folded state: every node under the root must
 * be a product or a shelf, and every active motion token under the root must
 * carry a curve from the closed easing set — a construct the renderer cannot
 * express refuses `venue15_unrenderable_construct` by name. First refusal in
 * sorted path order, byte-neutral: the caller appends nothing on a refusal. */
export function gateStorefront(state: Readonly<Record<string, Readonly<Record<string, number>>>>): Refusal | null {
  for (const path of Object.keys(state).toSorted()) {
    const bare = path.startsWith('motion:') ? path.slice('motion:'.length) : path;
    const segments = bare.split('/');
    const kind = segments[0] === ROOT ? segments[1] : undefined;
    if (path.startsWith(`${ROOT}/`) && kind !== undefined && !(KINDS as readonly string[]).includes(kind)) {
      return { rule: 'venue15_unrenderable_construct', path };
    }
    if (path.startsWith(`motion:${ROOT}/`) && state[path]?.['active'] === 1) {
      const curve = state[path]?.['curve'];
      if (curve !== undefined && !CLOSED_CURVES.includes(curve as (typeof CLOSED_CURVES)[number])) {
        return { rule: 'venue15_unrenderable_construct', path };
      }
    }
  }
  return null;
}

/** Build the storefront on a blank log: ONE gesture (mark_open..mark_close)
 * that journals the version, the root, two products, one shelf, and one
 * motion token — the same verbs a point-verb edit uses, stamped with the
 * caller's clock. The caller owns the engine; the log owns the memory. */
export function buildStorefrontDocument(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', ROOT, {});
  engine.append(t, 'human', 'set', VERSION_PATH, { tag: 1, major: 0, minor: 1, patch: 0 });
  engine.append(t, 'human', 'set', ROOT, { tag: 0, x: 0, y: 0, w: 960, h: 540 });
  engine.append(t, 'human', 'set', PRODUCT_1, { tag: 1, price: 499, stock: 12 });
  engine.append(t, 'human', 'set', PRODUCT_2, { tag: 1, price: 1299, stock: 4 });
  engine.append(t, 'human', 'set', SHELF_0, { tag: 2, x: 64, y: 64, w: 400, h: 120 });
  engine.append(t, 'human', 'set', MOTION_0, { active: 1, start: 64, end: 560, duration: 1000, curve: 3, at: 0 });
  engine.append(t, 'human', 'mark_close', ROOT, {});
}
