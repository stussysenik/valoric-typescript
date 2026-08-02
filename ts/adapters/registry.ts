//! The importer registry (openspec/changes/import-any). Source name → importer.
//! The surface's future "File → Import" menu reads `knownSources()`; an unknown source
//! is a named error, never a silent no-op. Registering a new importer touches nothing
//! that exists — the contract is the only thing an importer must satisfy.

import type { Append, Importer, Refusal } from './contract.ts';
import { reactImporter } from './react/index.ts';

const importers = new Map<string, Importer>([[reactImporter.source, reactImporter]]);

export function registerImporter(importer: Importer): void {
  importers.set(importer.source, importer);
}

export function knownSources(): readonly string[] {
  return [...importers.keys()].toSorted();
}

/**
 * Project `input` from `source` into document writes, appended through `append`.
 * The refusals are the contract's honesty: everything named, nothing dropped silently.
 */
export function importSource(
  append: Append,
  source: string,
  input: string,
  rootPath: string,
): { readonly refusals: readonly Refusal[]; readonly eventCount: number } {
  const importer = importers.get(source);
  if (importer === undefined) {
    throw new Error(`no importer for source '${source}' (known: ${knownSources().join(', ')})`);
  }
  const plan = importer.plan(input);
  return { refusals: plan.refusals, eventCount: importer.append(append, plan, rootPath) };
}
