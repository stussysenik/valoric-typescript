export type {
  ReactComponentType,
  ReactElementNode,
  ReactImportEvent,
  ReactImportPlan,
  ReactNode,
  ReactRefusal,
  ReactSourceFile,
  ReactStyle,
} from './model.ts';
export { appendReactImport, planReactImport } from './import.ts';
export { emitReactFiles } from './emit.ts';
export { reactExamplePage } from './example.ts';
export { readPage } from './read.ts';
export type { ReadPageResult } from './read.ts';

import type { Importer, ProjectionPlan } from '../contract.ts';
import { planReactImport, appendReactImport } from './import.ts';
import { readPage } from './read.ts';

/** The react source, as the registry knows it — the first member of the import family. */
export const reactImporter: Importer = {
  source: 'react',
  plan: (input: string): ProjectionPlan => {
    const { tree, refusals } = readPage(input);
    const planned = planReactImport(tree);
    return { events: planned.events, refusals: [...refusals, ...planned.refusals] };
  },
  append: (append, plan, rootPath) => appendReactImport(append, plan, rootPath),
};
