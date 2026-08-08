//! ts/adapters/vue/read.ts — the import-vue read (specs/import-vue 3.2
//! "import.ts + read.ts ship the importer"): the lane-named read of a vue
//! SFC source into a projection plan. One parser — the markup lane's
//! planMarkup with the vue dialect — nothing re-derived here.

import type { ProjectionPlan } from '../contract.ts';
import { planMarkup } from '../markup/parse.ts';

/** Reads a vue single-file component as document writes under the lane's root. */
export function readComponent(input: string, rootPath = 'vue/root'): ProjectionPlan {
  return planMarkup(input, 'vue', rootPath);
}
