//! apps/rung-09/document.ts — the rung-09 constraint documents
//! (openspec/changes/rung-09, specs/roundtrip/spec.md §1). A document
//! declares constraints over its boxes — the closed set `eq` (equal to a
//! target box's solved width), `prop` (a proportional share of the
//! projection), `min`/`max` (bounds) — as ordinary integer fields, through
//! the same verbs a point-verb edit uses. A constraint outside the closed
//! set, or a system with no solution, is refused by name with zero bytes;
//! the log carries constraint events only — solved geometry is derived,
//! never stored (T30). The fixture documents below are the gate's frozen
//! inputs: one per refusal and one clean form document.

import type { LogEngine } from '../../ts/canvas/binding.ts';

/** The rung's root — the document every projection solves. */
export const RUNG09 = 'rung09';

/** The three projection widths the gate solves at (T14). */
export const WIDTHS = { phone: 390, tablet: 768, desktop: 1440 } as const;

/** One gesture writing one box with its constraint fields. */
function box(engine: LogEngine, t: number, index: number, fields: Record<string, number>): void {
  engine.append(t, 'human', 'set', `${RUNG09}/box/${index}`, fields);
}

/** The clean form document: box/1 fills (no constraint), box/2+3 split the
 * projection 2:1 by share, box/4 equals box/3, box/5 fills clamped by its
 * max, box/6 is fixed. Boxes 2–5 journal constraint fields only — no solved
 * geometry (T30); the box law's default height (48) applies where no `h`
 * field exists. */
export function buildFormDocument(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
  box(engine, t, 1, { tag: 1, h: 64 });
  box(engine, t, 2, { tag: 2, prop: 2 });
  box(engine, t, 3, { tag: 3, prop: 1 });
  box(engine, t, 4, { tag: 4, eq: 3 });
  box(engine, t, 5, { tag: 5, max: 240 });
  box(engine, t, 6, { tag: 6, w: 200, h: 48 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** A constraint kind outside the closed set — `spring` is an ordinary field
 * to the core grammar, refused by the rung gate (`rung09_constraint_kind`). */
export function buildKindDoc(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
  box(engine, t, 1, { tag: 1, spring: 1, h: 48 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** An equal against a max-bound sibling, with the equal box's own min above
 * the sibling's max — the intersection is empty (`rung09_layout_unsolvable`). */
export function buildUnsolvableDoc(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
  box(engine, t, 1, { tag: 1, eq: 2, min: 300, h: 48 });
  box(engine, t, 2, { tag: 2, max: 100, h: 48 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** An animated constraint — motion stays the closed easing set, never a
 * simulation (`rung09_physics`). */
export function buildPhysicsDoc(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
  box(engine, t, 1, { tag: 1, tween: 1, h: 48 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** A constraint pointing at a box that does not exist (`rung09_orphan_constraint`). */
export function buildOrphanDoc(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
  box(engine, t, 1, { tag: 1, eq: 99, h: 48 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** A constraint chain with no geometric anchor — each box is a constraint
 * node resolving through the other (`rung09_constraint_on_constraint`). */
export function buildChainDoc(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
  box(engine, t, 1, { tag: 1, eq: 2, h: 48 });
  box(engine, t, 2, { tag: 2, eq: 1, h: 48 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** Solved geometry declared beside a constraint — two definitions of one box
 * (`rung09_solved_geometry`). */
export function buildGeometryDoc(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
  box(engine, t, 1, { tag: 1, eq: 2, w: 200, h: 48 });
  box(engine, t, 2, { tag: 2, prop: 1, h: 48 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** A non-positive share has no named default (`rung09_underdetermined`). */
export function buildZeroShareDoc(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', RUNG09, { tag: 1 });
  box(engine, t, 1, { tag: 1, prop: 0, h: 48 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}
