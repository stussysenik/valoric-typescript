//! ts/adapters/svelte/read.ts — the import-svelte read (specs/import-svelte
//! 2.2 "import.ts + read.ts ship the importer"): the lane-named read of a
//! svelte component source into a projection plan. One parser — the markup
//! lane's planMarkup with the svelte dialect — nothing re-derived here.

import type { ProjectionPlan } from '../contract.ts';
import { planMarkup } from '../markup/parse.ts';

/** Reads a svelte component source as document writes under the lane's root. */
export function readComponent(input: string, rootPath = 'svelte/root'): ProjectionPlan {
  return planMarkup(input, 'svelte', rootPath);
}
