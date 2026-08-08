//! The natural-language boundary. It preserves long briefs as evidence and
//! derives only facts that do not require model interpretation.

import type { Refusal } from '../../ts/canvas/binding.ts';

/** The first-user contract is 650 words; the hard ceiling is budgeted headroom. */
export const SUPPORTED_BRIEF_WORDS = 650;
export const MAX_BRIEF_WORDS = 1_200;

export interface BriefPlan {
  readonly text: string;
  readonly wordCount: number;
  readonly paragraphs: readonly string[];
  readonly headings: readonly string[];
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/u).length;
}

export function planBrief(text: string, maxWords = MAX_BRIEF_WORDS): BriefPlan | Refusal {
  const normalized = text.trim();
  const wordCount = countWords(normalized);
  if (wordCount === 0) return { rule: 'brief_empty', path: 'brief' };
  if (wordCount > maxWords) return { rule: 'brief_too_long', path: 'brief' };
  const paragraphs = normalized.split(/\n\s*\n/u).map((paragraph) => paragraph.trim()).filter(Boolean);
  const headings = paragraphs.filter((paragraph) => /^#{1,6}\s+\S/u.test(paragraph)).map((paragraph) => paragraph.replace(/^#{1,6}\s+/u, '').trim());
  return { text, wordCount, paragraphs, headings };
}
