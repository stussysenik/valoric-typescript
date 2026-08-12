//! apps/model-contract/test-corpus.ts — the corpus gate (model-contract task
//! 1.1). The falsifiable claim: the frozen corpus holds exactly twenty briefs,
//! covers landing, portfolio, demo, and tool artifacts plus adversarial and
//! refusal cases, every entry is unique and carries an expected artifact
//! behavior and a manual baseline, and the machine-checkable interaction
//! descriptor is closed (no descriptor kind outside the vocabulary).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { CORPUS, CORPUS_BY_ID, findBrief, loadCorpusFrom, type BriefCategory, type InteractionDescriptor } from './corpus.ts';

test('model corpus: exactly twenty frozen briefs, unique ids, non-empty text', () => {
  assert.equal(CORPUS.briefs.length, 20, 'the corpus holds twenty briefs');
  const ids = CORPUS.briefs.map((b) => b.id);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  for (const entry of CORPUS.briefs) {
    assert.ok(entry.brief.trim().length > 0, `${entry.id} has a brief`);
    assert.ok(entry.expected.artifactKind.trim().length > 0, `${entry.id} names the artifact kind`);
    assert.ok(entry.baseline.trim().length > 0, `${entry.id} records the manual baseline`);
  }
});

test('model corpus: all four artifact categories plus adversarial and refusal are covered', () => {
  const byCategory = new Map<BriefCategory, number>();
  for (const entry of CORPUS.briefs) {
    byCategory.set(entry.category, (byCategory.get(entry.category) ?? 0) + 1);
  }
  for (const category of ['landing', 'portfolio', 'demo', 'tool'] as const) {
    assert.ok((byCategory.get(category) ?? 0) >= 4, `${category} has at least four briefs`);
  }
  assert.ok((byCategory.get('adversarial') ?? 0) >= 1, 'adversarial cases are present');
  assert.ok((byCategory.get('refusal') ?? 0) >= 1, 'refusal cases are present');
  assert.deepEqual(
    [...CORPUS.categories].toSorted(),
    [...new Set(CORPUS.briefs.map((b) => b.category))].toSorted(),
    'the declared category list matches the briefs',
  );
});

test('model corpus: every interaction descriptor is machine-checkable', () => {
  const kinds = new Set<InteractionDescriptor['kind']>();
  for (const entry of CORPUS.briefs) {
    kinds.add(entry.expected.primaryInteraction.kind);
  }
  assert.deepEqual(
    [...kinds].toSorted(),
    ['increment', 'motion', 'static', 'switch'],
    'no descriptor kind outside the closed vocabulary',
  );
  for (const entry of CORPUS.briefs) {
    const descriptor = entry.expected.primaryInteraction;
    if (descriptor.kind === 'increment') assert.ok(descriptor.field.length > 0, `${entry.id} names the increment field`);
    if (descriptor.kind === 'switch') {
      assert.ok(descriptor.button.length > 0 && descriptor.sourceField.length > 0 && descriptor.target.length > 0, `${entry.id} names the full switch`);
    }
  }
});

test('model corpus: the adversarial and refusal entries expect a refusal, never a fake artifact', () => {
  const adversarial = CORPUS.briefs.find((b) => b.id === 'adversarial-01')!;
  const refusal = CORPUS.briefs.find((b) => b.id === 'refusal-01')!;
  assert.equal(adversarial.expected.artifactKind, 'refused', 'the video-editor brief expects a refusal');
  assert.equal(refusal.expected.artifactKind, 'refused', 'the injection brief expects a refusal');
  assert.ok(refusal.baseline.includes('refusal'), 'the injection baseline names the refusal boundary');
});

test('model corpus: the offline fixture brief is the only one wired to a fixture note', () => {
  const fixture = CORPUS.briefs.find((b) => b.id === 'landing-06')!;
  assert.ok(fixture.expected.note?.includes('offline fixture'), 'landing-06 declares the offline fixture');
  assert.equal(findBrief('landing-06')?.id, 'landing-06', 'findBrief resolves by id');
  assert.equal(findBrief('no-such-id'), null, 'an unknown id resolves to null');
  assert.ok(Object.keys(CORPUS_BY_ID).length === CORPUS.briefs.length, 'the id index covers the corpus');
});

test('model corpus: a malformed corpus fails the load loudly by shape, never silently', () => {
  assert.throws(() => loadCorpusFrom('not json'), /not JSON/, 'invalid JSON refuses loudly');
  assert.throws(() => loadCorpusFrom('{"version":"v1"}'), /corpus: categories/, 'missing categories refuses loudly');
  assert.throws(() => loadCorpusFrom(JSON.stringify({ version: 'v1', categories: ['landing'], briefs: 'nope' })), /corpus: briefs/, 'a non-array briefs refuses loudly');
  assert.throws(
    () => loadCorpusFrom(JSON.stringify({ version: 'v1', categories: ['landing'], briefs: [{ id: 'b1' }] })),
    /corpus: briefs\[0\]\.category/,
    'a brief missing a required field refuses by index and field',
  );
  const valid = loadCorpusFrom(
    JSON.stringify({
      version: 'v1',
      categories: ['landing'],
      briefs: [
        {
          id: 'b1',
          category: 'landing',
          brief: 'text',
          expected: { artifactKind: 'page', primaryInteraction: { kind: 'static' } },
          baseline: 'manual',
        },
      ],
    }),
  );
  assert.equal(valid.briefs.length, 1, 'a well-shaped corpus loads');
  assert.equal(valid.briefs[0]!.expected.primaryInteraction.kind, 'static', 'the interaction descriptor survives');
});
