import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { parseUtterance } from './intent.ts';

test('maps each closed verb to an intent', () => {
  const cases = [
    ['verify ./verify.sh', 'verify'],
    ['deliver templates/hero', 'deliver'],
    ['review the workspace face', 'review'],
    ['promote text', 'promote'],
    ['status', 'status'],
    ['help', 'help'],
  ] as const;
  for (const [utterance, verb] of cases) {
    const r = parseUtterance(utterance);
    assert.equal(r.kind, 'intent');
    if (r.kind === 'intent') assert.equal(r.intent.verb, verb);
  }
});

test('keeps multiple args in order', () => {
  const r = parseUtterance('verify tasks/night/settle-probe.sh 20');
  assert.equal(r.kind, 'intent');
  if (r.kind === 'intent') {
    assert.deepEqual(r.intent.args, ['tasks/night/settle-probe.sh', '20']);
  }
});

test('an empty utterance refuses intents_ambiguous with a clarifying question', () => {
  const r = parseUtterance('   ');
  assert.equal(r.kind, 'refusal');
  if (r.kind === 'refusal') {
    assert.equal(r.refusal.name, 'intents_ambiguous');
    assert.ok(r.refusal.question.length > 0);
  }
});

test('an unknown word refuses intents_unknown and names the vocabulary', () => {
  const r = parseUtterance('make it purple');
  assert.equal(r.kind, 'refusal');
  if (r.kind === 'refusal') {
    assert.equal(r.refusal.name, 'intents_unknown');
    assert.match(r.refusal.reason, /make/);
    assert.match(r.refusal.question, /verify/);
  }
});

test('an arg-taking verb with no argument refuses intents_ambiguous', () => {
  for (const utterance of ['verify', 'deliver', 'review', 'promote']) {
    const r = parseUtterance(utterance);
    assert.equal(r.kind, 'refusal');
    if (r.kind === 'refusal') {
      assert.equal(r.refusal.name, 'intents_ambiguous');
      assert.ok(r.refusal.question.length > 0);
    }
  }
});

test('extra arguments on a zero-arg verb refuse intents_ambiguous', () => {
  for (const utterance of ['status now', 'help me']) {
    const r = parseUtterance(utterance);
    assert.equal(r.kind, 'refusal');
    if (r.kind === 'refusal') {
      assert.equal(r.refusal.name, 'intents_ambiguous');
      assert.match(r.refusal.question, /no arguments/);
    }
  }
});

test('case matters: a capitalized verb is outside the closed vocabulary', () => {
  const r = parseUtterance('Status');
  assert.equal(r.kind, 'refusal');
  if (r.kind === 'refusal') assert.equal(r.refusal.name, 'intents_unknown');
});
