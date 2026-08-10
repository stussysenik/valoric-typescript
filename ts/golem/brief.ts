//! GS-1: the showcase brief is a typed, assertable value — not prose in a
//! prompt. A valid brief names its archetype, the IR features it exercises, and
//! the refusal set applied; `validateBrief` rejects empty or over-long briefs by
//! name so a test can prove the boundary.

import { REFUSAL_RULES } from '../ir/refusal-rules.ts';

export interface BriefSection {
  readonly name: string;
  /** IR node kinds this section exercises (NStack, NEach, NInput, ...). */
  readonly features: readonly string[];
}

export interface ShowcaseBrief {
  readonly archetype: string;
  readonly derivation: { kind: 'template' | 'import' | 'remix' | 'blank'; source: string };
  readonly description: string;
  readonly design: { theme: 'dark' | 'light'; responsive: readonly number[] };
  /** ≥3 sections, each exercising a distinct IR feature. */
  readonly sections: readonly BriefSection[];
  /** Refusal rules applied during generation (must be drawn from REFUSAL_RULES). */
  readonly refusals: readonly string[];
  readonly budget: { maxEvents: number; maxComponents: number };
}

export interface BriefRefusal {
  readonly rule: 'brief_empty' | 'brief_too_long' | 'brief_unknown_refusal' | 'brief_too_few_sections';
  readonly path: string;
}

/** The showcase app: a small task board. Exercises nested stacks, a list
 * (NEach), a form (NInput+NButton), a router (NScreen), and a typed edge. */
export const SHOWCASE_BRIEF: ShowcaseBrief = {
  archetype: 'task-board',
  derivation: { kind: 'blank', source: 'generative-showcase GS-1' },
  description:
    'a task board with a board list, a selected board’s columns and cards, and a new-task form; light theme, responsive at 320/768/1440',
  design: { theme: 'light', responsive: [320, 768, 1440] },
  sections: [
    { name: 'board-list', features: ['NStack', 'NText', 'NButton'] },
    { name: 'board-detail', features: ['NStack', 'NEach', 'NText'] },
    { name: 'new-task-form', features: ['NInput', 'NButton', 'NStack'] },
    { name: 'router', features: ['NScreen'] },
  ],
  refusals: ['projection_unsupported', 'projection_unknown_kind'],
  budget: { maxEvents: 64, maxComponents: 24 },
};

/** The second showcase brief (GS-6): a metrics dashboard. A different archetype
 * to the task-board baseline so the two-run comparison measures acceptance
 * across briefs. Exercises a stat grid (NEach), a list (NEach), a filter
 * form (NInput+NButton), and a router (NScreen). */
export const SHOWCASE_BRIEF_B: ShowcaseBrief = {
  archetype: 'dashboard',
  derivation: { kind: 'blank', source: 'generative-showcase GS-6' },
  description:
    'a metrics dashboard with a stat grid, a selected panel’s activity list, and a filter form; dark theme, responsive at 320/768/1440',
  design: { theme: 'dark', responsive: [320, 768, 1440] },
  sections: [
    { name: 'stat-grid', features: ['NStack', 'NEach', 'NText'] },
    { name: 'activity-list', features: ['NStack', 'NEach', 'NText'] },
    { name: 'filter-form', features: ['NInput', 'NButton', 'NStack'] },
    { name: 'router', features: ['NScreen'] },
  ],
  refusals: ['projection_unsupported', 'projection_unknown_kind'],
  budget: { maxEvents: 64, maxComponents: 24 },
};

/** Returns a BriefRefusal on rejection, or null when the brief is valid.
 * Pure: callers get a value they can assert against, never a thrown error. */
export function validateBrief(brief: ShowcaseBrief): BriefRefusal | null {
  if (!brief.archetype || !brief.description) {
    return { rule: 'brief_empty', path: 'archetype|description' };
  }
  if (brief.sections.length < 3) {
    return { rule: 'brief_too_few_sections', path: `sections:${brief.sections.length}` };
  }
  if (brief.budget.maxComponents > 64 || brief.budget.maxEvents > 256) {
    return { rule: 'brief_too_long', path: `budget.maxComponents=${brief.budget.maxComponents}` };
  }
  for (const r of brief.refusals) {
    if (!REFUSAL_RULES.includes(r)) {
      return { rule: 'brief_unknown_refusal', path: r };
    }
  }
  return null;
}
