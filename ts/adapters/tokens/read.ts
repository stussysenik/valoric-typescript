//! ts/adapters/tokens/read.ts — the import-tokens read seam (specs/import-tokens
//! round trip 2: "the token seam resolves the same values the file carried").
//! A folded `theme:` node resolves by its token name — `"color:bg"` reads
//! `theme/color/bg.value`. Pure; null when the document holds no such token.
//! The typed surface constants live in ts/design/tokens.ts (the design-system
//! seam); this module reads DOCUMENT data, never the surface constants.

import type { State } from '../../index.ts';

/** The document path a token name folds to: `"kind:name"` -> `theme/kind/name`. */
export function tokenPath(name: string): string {
  const colon = name.indexOf(':');
  if (colon <= 0 || colon === name.length - 1) return '';
  return `theme/${name.slice(0, colon)}/${name.slice(colon + 1)}`;
}

/** The folded value of a token, or null when the document holds no such token. */
export function readToken(state: State, name: string): number | null {
  const path = tokenPath(name);
  if (path === '') return null;
  const node = state[path];
  return node?.value ?? null;
}
