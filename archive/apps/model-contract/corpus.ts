//! apps/model-contract/corpus.ts — the frozen first-user corpus loader
//! (openspec/changes/model-contract, task 1.1). Twenty natural-language briefs
//! covering landing, portfolio, demo, and tool artifacts plus adversarial and
//! refusal cases, each with the expected artifact behavior and the manual
//! baseline. The corpus is evaluation data over JSON — the offline gates read
//! it, a provider run is scored against it, and an entry without a fixture is
//! NOT PROVEN until a provider run or the user's review proves it.

import { readFileSync } from 'node:fs';

/** The interaction a brief's artifact must prove, in machine-checkable form.
 * `static` is an honest no-interaction artifact; `increment` is a value that
 * grows by a typed operation; `switch` is a live wire from a button field to
 * a target field; `motion` is a typed motion track on load. */
export type InteractionDescriptor =
  | { readonly kind: 'static' }
  | { readonly kind: 'increment'; readonly field: string }
  | { readonly kind: 'switch'; readonly button: string; readonly sourceField: string; readonly target: string }
  | { readonly kind: 'motion' };

export type BriefCategory = 'landing' | 'portfolio' | 'demo' | 'tool' | 'adversarial' | 'refusal';

export interface CorpusEntry {
  readonly id: string;
  readonly category: BriefCategory;
  readonly brief: string;
  readonly expected: {
    readonly artifactKind: string;
    readonly primaryInteraction: InteractionDescriptor;
    readonly note?: string;
  };
  readonly baseline: string;
}

export interface MediaCorpus {
  readonly version: string;
  readonly categories: readonly BriefCategory[];
  readonly briefs: readonly CorpusEntry[];
}

const CORPUS_URL = new URL('./corpus.json', import.meta.url);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The constructive shape gate at the load boundary: the corpus JSON must
 * carry the full frozen shape or the load fails LOUDLY, naming the broken
 * field. A well-formed JSON with a drifted shape is a broken contract, never
 * silently-undefined data. */
export function loadCorpusFrom(text: string): MediaCorpus {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('corpus: not JSON');
  }
  if (!isRecord(parsed) || typeof parsed.version !== 'string' || parsed.version === '') {
    throw new Error('corpus: version');
  }
  if (!Array.isArray(parsed.categories) || !parsed.categories.every((c) => typeof c === 'string')) {
    throw new Error('corpus: categories');
  }
  if (!Array.isArray(parsed.briefs)) {
    throw new Error('corpus: briefs');
  }
  for (const [index, brief] of parsed.briefs.entries()) {
    if (!isRecord(brief)) throw new Error(`corpus: briefs[${index}]`);
    const label = `corpus: briefs[${index}]`;
    if (typeof brief.id !== 'string' || brief.id === '') throw new Error(`${label}.id`);
    if (typeof brief.category !== 'string' || brief.category === '') throw new Error(`${label}.category`);
    if (typeof brief.brief !== 'string' || brief.brief === '') throw new Error(`${label}.brief`);
    if (typeof brief.baseline !== 'string' || brief.baseline === '') throw new Error(`${label}.baseline`);
    if (!isRecord(brief.expected)) throw new Error(`${label}.expected`);
    if (typeof brief.expected.artifactKind !== 'string' || brief.expected.artifactKind === '') throw new Error(`${label}.expected.artifactKind`);
    const interaction = brief.expected.primaryInteraction;
    if (!isRecord(interaction) || typeof interaction.kind !== 'string' || interaction.kind === '') throw new Error(`${label}.expected.primaryInteraction`);
  }
  return parsed as MediaCorpus;
}

/** Load the frozen corpus. Pure read of the JSON on disk — the data is the
 * contract, so a malformed corpus fails the load loudly (the shape gate
 * above), never silently. */
export function loadCorpus(): MediaCorpus {
  return loadCorpusFrom(readFileSync(CORPUS_URL, 'utf8'));
}

/** The singleton the gates share: one parse, one frozen view. */
export const CORPUS: MediaCorpus = loadCorpus();

/** The frozen briefs by id — the key a report and a provider run address. */
export const CORPUS_BY_ID: Readonly<Record<string, CorpusEntry>> = Object.fromEntries(
  CORPUS.briefs.map((entry) => [entry.id, entry]),
);

/** Find one frozen brief, or null when the id is not in the corpus. */
export function findBrief(id: string): CorpusEntry | null {
  return CORPUS_BY_ID[id] ?? null;
}
