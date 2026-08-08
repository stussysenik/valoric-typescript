//! Lane: lessons-delta (openspec/changes/agentic-loop/, batch 1). One
//! headless fold of the corpus since the last delta: ranked refusal
//! classes with raw counts, named pending verdicts, reveals routed to
//! mechanisms — and a lesson that cites no requirement and no gate
//! refuses (`loop_unevidenced`) with zero bytes. Maps every round-trip
//! clause of specs/lessons-delta/spec.md to an assertion. The gate:
//! `node --test tasks/test-lessons.mjs`.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { journalGeneration, journalReveal } from './corpus/journal.mjs';
import { deltaFromCorpus } from './lessons.mjs';

function corpusDir() {
  return mkdtempSync(join(tmpdir(), 'lessons-delta-'));
}

function cleanup(dir) {
  rmSync(dir, { recursive: true, force: true });
}

const BASE = {
  kind: 'generation',
  briefId: '2026-08-08-landing-001',
  model: 'deepseek-v4-flash',
  archetype: 'landing',
  events: 42,
  components: 7,
  bytes: 2100,
  gateResult: 'pass',
  refusals: [],
  timestamp: 1723123456000,
};

test('lessons-delta: refusal classes rank with raw counts, never bare percentages', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'grammar', path: 'a' }], timestamp: BASE.timestamp + 1 });
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'grammar', path: 'b' }], timestamp: BASE.timestamp + 2 });
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'depth', path: 'c' }], timestamp: BASE.timestamp + 3 });
    journalGeneration(dir, BASE);
    const out = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in out);
    const classes = out.ok.classes;
    assert.deepEqual(classes, [
      { rule: 'grammar', count: 2 },
      { rule: 'depth', count: 1 },
    ], 'ranked by frequency, ties broken by rule name');
    for (const c of classes) assert.equal(typeof c.count, 'number');
  } finally {
    cleanup(dir);
  }
});

test('lessons-delta: pending verdicts are named and counted, never implied green', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, { ...BASE, userVerdict: 'accepted', timestamp: BASE.timestamp + 1 });
    journalGeneration(dir, { ...BASE, userVerdict: 'pending', briefId: 'b', timestamp: BASE.timestamp + 2 });
    journalGeneration(dir, { ...BASE, userVerdict: 'refused', briefId: 'c', timestamp: BASE.timestamp + 3 });
    const out = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in out);
    assert.deepEqual(out.ok.pendingVerdicts, ['b']);
    assert.equal(out.ok.pendingVerdicts.length, 1, 'count of pending rows printed');
  } finally {
    cleanup(dir);
  }
});

test('lessons-delta: an uncited lesson refuses with zero bytes', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, BASE);
    const out = deltaFromCorpus(dir, {
      since: null,
      lessons: [{ rule: 'grammar' }],
    });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'loop_unevidenced');
    assert.equal(out.deltaBytes, 0, 'zero bytes produced');
  } finally {
    cleanup(dir);
  }
});

test('lessons-delta: a cited lesson names requirement, gate, and mechanism', () => {
  const dir = corpusDir();
  try {
    journalReveal(dir, { kind: 'reveal', claim: 'grammar refusals became a gate line', mechanism: 'refusal-rule', timestamp: BASE.timestamp + 1 });
    const out = deltaFromCorpus(dir, {
      since: null,
      lessons: [{
        rule: 'grammar',
        requirement: 'corpus-journal: refusals name rule and path',
        gate: 'specs/corpus-journal/spec.md:33',
        mechanism: 'refusal-rule',
      }],
    });
    assert.ok('ok' in out);
    assert.equal(out.ok.lessons[0].mechanism, 'refusal-rule');
    assert.equal(out.ok.lessons[0].gate, 'specs/corpus-journal/spec.md:33');
    assert.deepEqual(out.ok.perMechanism, { 'refusal-rule': 1 }, 'the reveal routed to its mechanism');
  } finally {
    cleanup(dir);
  }
});

test('lessons-delta: an uncited-by-evidence lesson is a counted defect, not silence', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, BASE);
    const out = deltaFromCorpus(dir, {
      since: null,
      lessons: [{
        rule: 'not-in-corpus',
        requirement: 'x',
        gate: 'y',
        mechanism: 'gate',
      }],
    });
    assert.ok('ok' in out);
    assert.equal(out.ok.lessonDefects, 1, 'a lesson with no red-first diff in the corpus is counted');
  } finally {
    cleanup(dir);
  }
});

test('lessons-delta: the same corpus prints the same delta twice', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'grammar', path: 'a' }] });
    journalReveal(dir, { kind: 'reveal', claim: 'c', mechanism: 'gate', timestamp: BASE.timestamp + 1 });
    const first = deltaFromCorpus(dir, { since: null, lessons: [] });
    const second = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in first && 'ok' in second);
    assert.equal(first.ok.deltaText, second.ok.deltaText, 'byte determinism');
  } finally {
    cleanup(dir);
  }
});

test('lessons-delta: a metric not derived from corpus records refuses by name', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, BASE);
    const out = deltaFromCorpus(dir, { since: null, lessons: [], wallClock: Date.now() });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'loop_invented_metric');
  } finally {
    cleanup(dir);
  }
});

test('lessons-delta: an unparseable record refuses by name', () => {
  const dir = corpusDir();
  try {
    writeFileSync(join(dir, 'garbage.json'), '{not json', 'utf8');
    const out = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'loop_unreadable');
  } finally {
    cleanup(dir);
  }
});
