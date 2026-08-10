// Type seam for journal.mjs. A sibling .d.mts (not .d.ts) resolves for an
// explicit `.mjs` import under moduleResolution:bundler — a .d.ts next to a
// .mjs does NOT resolve for an explicit-extension import (TS7016), and a
// declare-module augmentation is rejected because the .mjs is a real untyped
// module (TS2665). The .d.mts is picked up by tsc only; node resolves the .mjs
// at runtime via the explicit extension in the consumer's import.
export function journalGeneration(
  dir: string,
  input: unknown,
): { readonly ok: { readonly path: string } } | { readonly refusal: string; readonly bytesAppended?: number };
export function journalReveal(
  dir: string,
  input: unknown,
): { readonly ok: { readonly path: string } } | { readonly refusal: string; readonly bytesAppended?: number };
export function readCorpus(dir: string): readonly unknown[];
export function foldCorpus(dir: string): readonly unknown[];
export const VERDICTS: readonly string[];
