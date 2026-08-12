//! apps/rung-01/document.ts — the landing-page document, built through the
//! point verb's typed surface (openspec/changes/rung-01, spec §1).
//!
//! One main, one section, one div — styled boxes with integer geometry. No
//! wires, no motion, no expressions: interactivity is rung 02, motion is
//! rung 03, import is rung 04. The boundary gate refuses those constructs
//! by name so a rung-01 document can never accidentally hold them.

import { LogEngine, type Kind } from '../../ts/canvas/binding.ts';

/** The landing page's address book — paths, not values. */
export const LANDING = {
  root: 'rung01',
  section: 'rung01/1',
  div: 'rung01/2',
} as const;

/** The rung's refusal boundary: constructs this rung refuses, named, with
 * zero bytes appended. A candidate is refused if its path names a wire, a
 * motion, or an expression. */
export type RungRefusal = { readonly name: string; readonly path: string };

export function refuseOpaque(path: string): RungRefusal | null {
  if (path.startsWith('wire:')) return { name: 'rung01_unwired', path };
  if (path.startsWith('motion:') || path.includes('/expr/') || path.startsWith('expr/')) {
    return { name: 'rung01_static', path };
  }
  return null;
}

/** The landing-page document as canonical log events: main, section, div —
 * every node one gesture, every coordinate an integer. The document opens
 * with its project version header (meta/version node, rung-10 spec §1) — the
 * pack reads the version from the folded document, never from a caller. */
export function buildLandingLog(): string {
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
  gesture(LANDING.root, { tag: 4, x: 0, y: 0, w: 640, h: 360 });
  gesture(LANDING.section, { tag: 3, x: 24, y: 24, w: 280, h: 120 });
  gesture(LANDING.div, { tag: 0, x: 340, y: 24, w: 240, h: 120 });
  return engine.events();
}
