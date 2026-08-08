import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { MAX_BRIEF_WORDS, SUPPORTED_BRIEF_WORDS, countWords, planBrief } from './brief.ts';

test('brief: preserves a complex brief at the supported 650-word floor', () => {
  const text = `# Product\n\n${Array.from({ length: SUPPORTED_BRIEF_WORDS - 2 }, (_, i) => `word${i}`).join(' ')}`;
  const result = planBrief(text);
  assert.equal('text' in result, true);
  if (!('text' in result)) return;
  assert.equal(result.text, text, 'the original brief is preserved');
  assert.equal(result.wordCount, SUPPORTED_BRIEF_WORDS, 'the full brief is counted');
  assert.deepEqual(result.headings, ['Product'], 'explicit headings are retained');
});

test('brief: paragraphs are ordered evidence, not an inferred summary', () => {
  const result = planBrief('Audience\n\nContent\n\nBehavior');
  assert.deepEqual('text' in result ? result.paragraphs : [], ['Audience', 'Content', 'Behavior']);
});

test('brief: empty and over-budget input refuse by name', () => {
  assert.deepEqual(planBrief('   '), { rule: 'brief_empty', path: 'brief' });
  const tooLong = Array.from({ length: MAX_BRIEF_WORDS + 1 }, () => 'word').join(' ');
  assert.deepEqual(planBrief(tooLong), { rule: 'brief_too_long', path: 'brief' });
  assert.equal(countWords('one  two\nthree'), 3, 'word counting handles whitespace');
});
