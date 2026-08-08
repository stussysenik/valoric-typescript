//! apps/rung-11/document.ts — the rung-11 review documents
//! (openspec/changes/rung-11, specs/review/spec.md §1–2). The first
//! reviewed artifact: a typed proposal that writes a color outside the
//! closed token set — grammar-valid document data (arbitrary fields are
//! legal), refused by the design-token eval suite by name. The loop journals
//! the proposal as ONE `w:"golem"` gesture; the review reads the fold and
//! never writes; the offered fix lands only through the accept gate.

import { DARK_COLOR as COLOR, TYPE, SPACING } from '../../ts/design/tokens.ts';
import { LogEngine, foldEvents } from '../../ts/canvas/binding.ts';
import type { State } from '../../ts/index.ts';
import { acceptProposal } from '../rung-08/document.ts';
import type { Op } from '../../ts/index.ts';

/** The reviewed artifact's root node. */
export const ROOT = 'panel';

/** A typed proposal that writes `color: 0xff00ff` — a value outside the
 * closed color set (ts/design/tokens.ts). The grammar accepts it; the
 * design-token rule names the violation; the offered fix removes the field. */
export const BAD_COLOR_OP: Op = {
  id: '',
  name: 'golem',
  fwd: { 'panel': { tag: 1, color: 0xff00ff, w: 320, h: 120 } },
  inv: {},
  from: 0,
  to: 0,
};

/** Journals the proposal under review as ONE golem gesture — what the
 * review names, fixes, and the log alone reconstructs. */
export function buildProposalDocument(engine: LogEngine, t: number): void {
  acceptProposal(engine, BAD_COLOR_OP, t);
}

/** The review's base document: a clean, token-valid state the gate reviews
 * against. Every value is a closed-set token, so a proposal's writes are
 * the only violations the suite can name (the gate's exact-finding
 * assertions demand a clean baseline). */
export function buildReviewDocument(): { readonly state: State } {
  const engine = new LogEngine();
  let t = 0;
  const append = (kind: 'set' | 'mark_open' | 'mark_close', path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'human', kind, path, fields);
    t += 1;
  };
  const gesture = (path: string, fields: Readonly<Record<string, number>>): void => {
    append('mark_open', path, {});
    append('set', path, fields);
    append('mark_close', path, {});
  };

  gesture(ROOT, { tag: 1, color: COLOR.accent, w: 320, h: 120 });
  gesture('hero/title', { size: TYPE.body });
  gesture('box/hero', { gap: SPACING.s12 });

  const state = foldEvents(engine.events());
  engine.free();
  return { state };
}
