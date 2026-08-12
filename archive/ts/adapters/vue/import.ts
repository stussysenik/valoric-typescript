//! ts/adapters/vue/import.ts — the import-vue lane (openspec/changes/
//! projections, specs/import-vue): a vue single-file component is a
//! projection into the document. The parser is the markup lane's shared
//! reader — this lane adds NO second parser; it names the dialect, adds the
//! file cap, and keeps the importer shape the registry already wires.
//!
//! The refusal vocabulary (one spelling, shared with the react lane): every
//! construct the closed set cannot hold is refused by name — the markup
//! reader's spellings (`tag is not representable`, `expression value is not
//! representable`, ...) ARE the `import_unmappable` class; nothing is
//! silently dropped (`projection_silent_drop` never fires — every construct
//! either imports or refuses); a file over MAX_LOC lines refuses
//! (`projection_too_large`) before any parse begins, zero bytes.

import type { Importer, ProjectionPlan } from '../contract.ts';
import { planMarkup } from '../markup/parse.ts';
import { vueImporter } from '../markup/index.ts';

/** The file cap (specs/import-vue: "~50k LOC"): a single-file component
 * over this refuses before any parse begins. */
export const MAX_LOC = 50_000;

/** The lane's plan: the cap first, then the shared markup reader. */
export function planComponent(input: string, rootPath = 'vue/root'): ProjectionPlan {
  if (input.split('\n').length > MAX_LOC) {
    return {
      events: [],
      refusals: [{ path: rootPath, construct: 'file', reason: 'projection_too_large' }],
    };
  }
  return planMarkup(input, 'vue', rootPath);
}

/** The lane importer: the markup importer's append behind the capped plan.
 * The registry's vueImporter remains wired (same parser, uncapped); the
 * wiring lane may point it here. */
export const vueImport: Importer = {
  source: 'vue',
  plan: planComponent,
  append: vueImporter.append,
};
