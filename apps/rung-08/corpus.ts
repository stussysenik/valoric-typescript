//! apps/rung-08/corpus.ts — the prompt corpus (rung-08 task 2.1). Each entry
//! names a whole app in the numeric IR: layout nodes, fields, at most one
//! wire, at most one motion — all three verbs, no text. Every prompt is a
//! frozen-tape key (`ts/golem/index.ts` MOCK_TAPE), so the propose leg is
//! deterministic under node with no API key (golem law).

import { MOCK_TAPE } from '../../ts/golem/index.ts';
import type { State } from '../../ts/index.ts';

export interface CorpusEntry {
  readonly prompt: string;
  readonly whole: boolean;
  readonly verbs: readonly ('layout' | 'field' | 'wire' | 'motion')[];
}

export const CORPUS: readonly CorpusEntry[] = [
  {
    prompt: 'a counter with one button that adds one',
    whole: true,
    verbs: ['layout', 'field', 'motion'],
  },
  {
    prompt: 'a page for a ramen shop with the name, the hours, and three dishes with prices',
    whole: true,
    verbs: ['layout', 'field'],
  },
];

/** The frozen state the tape promises for a corpus prompt, if one exists. */
export function tapeState(prompt: string): State | undefined {
  return MOCK_TAPE[prompt];
}
