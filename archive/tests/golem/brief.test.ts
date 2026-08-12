//! GS-1 gate: the showcase brief is a typed, assertable value. `validateBrief`
//! accepts the canonical showcase brief and rejects empty / over-long / unknown
//! refusals by name — never a thrown error, so a test can prove the boundary.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { SHOWCASE_BRIEF, validateBrief, type ShowcaseBrief } from '../../ts/golem/brief.ts';

test('GS-1: validateBrief accepts the showcase brief', () => {
  assert.equal(validateBrief(SHOWCASE_BRIEF), null);
});

test('GS-1: the showcase brief exercises ≥3 sections with distinct IR features', () => {
  assert.ok(SHOWCASE_BRIEF.sections.length >= 3, '≥3 sections');
  const allFeatures = SHOWCASE_BRIEF.sections.flatMap((s) => s.features);
  const required = ['NStack', 'NEach', 'NInput', 'NButton', 'NScreen'];
  for (const f of required) {
    assert.ok(allFeatures.includes(f), `exercises ${f}`);
  }
});

test('GS-1: validateBrief rejects an empty brief (brief_empty)', () => {
  const empty = { ...SHOWCASE_BRIEF, archetype: '', description: '' };
  const r = validateBrief(empty);
  assert.ok(r !== null, 'rejected');
  assert.equal(r!.rule, 'brief_empty');
});

test('GS-1: validateBrief rejects <3 sections (brief_too_few_sections)', () => {
  const tooFew: ShowcaseBrief = { ...SHOWCASE_BRIEF, sections: SHOWCASE_BRIEF.sections.slice(0, 1) };
  const r = validateBrief(tooFew);
  assert.ok(r !== null, 'rejected');
  assert.equal(r!.rule, 'brief_too_few_sections');
});

test('GS-1: validateBrief rejects an over-long budget (brief_too_long)', () => {
  const overLong: ShowcaseBrief = {
    ...SHOWCASE_BRIEF,
    budget: { ...SHOWCASE_BRIEF.budget, maxComponents: 1000 },
  };
  const r = validateBrief(overLong);
  assert.ok(r !== null, 'rejected');
  assert.equal(r!.rule, 'brief_too_long');
});

test('GS-1: validateBrief refuses an unknown refusal rule (brief_unknown_refusal)', () => {
  const badRefusal: ShowcaseBrief = {
    ...SHOWCASE_BRIEF,
    refusals: ['not_a_real_rule'],
  };
  const r = validateBrief(badRefusal);
  assert.ok(r !== null, 'rejected');
  assert.equal(r!.rule, 'brief_unknown_refusal');
});
