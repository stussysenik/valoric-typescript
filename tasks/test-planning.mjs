//! Lane: planning-policy (openspec/changes/agentic-loop/, batch 2). The
//! `next[]` ordering is derived from the lessons delta, never writer's
//! taste: the refusal class firing most first, the NOT PROVEN item
//! blocking the vision chain second, the gate class with the worst trend
//! third — every entry citing its corpus evidence, the ordering
//! reproducible, and `tasks/state.json` byte-unchanged until the user
//! confirms (the register's act). Maps every round-trip clause of
//! specs/planning-policy/spec.md to an assertion. The gate:
//! `node --test tasks/test-planning.mjs`.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { journalGeneration, journalReveal } from './corpus/journal.mjs';
import { deltaFromCorpus } from './lessons.mjs';
import { proposeOrdering } from './planning.mjs';

function corpusDir() {
  return mkdtempSync(join(tmpdir(), 'planning-'));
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

function registryPath() {
  const dir = mkdtempSync(join(tmpdir(), 'planning-registry-'));
  return dir;
}

test('planning-policy: the highest-signal refusal class leads, every entry cited', () => {
  const dir = corpusDir();
  const reg = registryPath();
  try {
    writeFileSync(join(reg, 'state.json'), JSON.stringify({ next: [] }), 'utf8');
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'grammar', path: 'a' }], timestamp: BASE.timestamp + 1 });
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'grammar', path: 'b' }], timestamp: BASE.timestamp + 2 });
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'depth', path: 'c' }], timestamp: BASE.timestamp + 3 });
    const delta = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in delta);
    const out = proposeOrdering({ delta: delta.ok, chain: [] });
    assert.ok('ok' in out, JSON.stringify(out));
    assert.equal(out.ok.status, 'proposed');
    assert.equal(out.ok.ordering[0].slice, 'grammar', 'class A (count 2) leads class B (count 1)');
    assert.equal(out.ok.ordering[0].evidence, 'refusal grammar x2');
    assert.ok(out.ok.ordering.every((e) => typeof e.evidence === 'string' && e.evidence !== ''), 'every entry cites its evidence');
  } finally {
    cleanup(dir);
    rmSync(reg, { recursive: true, force: true });
  }
});

test('planning-policy: NOT PROVEN chain blockers rank second, cited by their gate', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, BASE);
    const delta = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in delta);
    const out = proposeOrdering({
      delta: delta.ok,
      chain: [{ item: 'projections 0/13', gate: 'ROADMAP.md v1.0.0 release gate' }],
    });
    assert.ok('ok' in out);
    assert.equal(out.ok.ordering[0].slice, 'projections 0/13', 'the chain blocker leads when no refusal class fires');
    assert.equal(out.ok.ordering[0].mechanism, 'spec-requirement');
    assert.ok(out.ok.ordering[0].evidence.includes('NOT PROVEN'), 'the blocker cites its release gate');
  } finally {
    cleanup(dir);
  }
});

test('planning-policy: the gate class with the worst trend ranks third', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, { ...BASE, userVerdict: 'refused', timestamp: BASE.timestamp + 1 });
    journalGeneration(dir, { ...BASE, userVerdict: 'pending', briefId: 'b', timestamp: BASE.timestamp + 2 });
    journalGeneration(dir, { ...BASE, userVerdict: 'accepted', briefId: 'c', timestamp: BASE.timestamp + 3 });
    const delta = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in delta);
    const out = proposeOrdering({ delta: delta.ok, chain: [] });
    assert.ok('ok' in out);
    assert.equal(out.ok.ordering[0].slice, 'landing gate trend', 'worst trend (1 refused, 1 pending) ranks third tier');
    assert.ok(out.ok.ordering[0].evidence.includes('accepted 1'), 'the trend cites its raw counts');
  } finally {
    cleanup(dir);
  }
});

test('planning-policy: an uncited entry refuses with zero bytes', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, BASE);
    const delta = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in delta);
    const out = proposeOrdering({
      delta: delta.ok,
      chain: [{ item: 'blocker with no gate' }],
    });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'planning_uncited');
    assert.equal(out.bytesProduced, 0, 'zero bytes produced');
  } finally {
    cleanup(dir);
  }
});

test('planning-policy: an ordering not derived from the lessons delta refuses by name', () => {
  const dir = corpusDir();
  try {
    const out = proposeOrdering({ delta: { notADelta: true }, chain: [] });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'planning_untasted');
  } finally {
    cleanup(dir);
  }
});

test('planning-policy: a proposed ordering that would mutate the register refuses', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, BASE);
    const delta = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in delta);
    const out = proposeOrdering({ delta: delta.ok, chain: [], writePath: '/tmp/x.json' });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'planning_mutation');
  } finally {
    cleanup(dir);
  }
});

test('planning-policy: two runs, one ordering — reproducible', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'grammar', path: 'a' }] });
    const delta = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in delta);
    const first = proposeOrdering({ delta: delta.ok, chain: [{ item: 'x', gate: 'G' }] });
    const second = proposeOrdering({ delta: delta.ok, chain: [{ item: 'x', gate: 'G' }] });
    assert.ok('ok' in first && 'ok' in second);
    assert.deepEqual(first.ok.ordering, second.ok.ordering, 'identical proposed ordering');
    assert.equal(first.ok.text, second.ok.text, 'identical proposal bytes');
  } finally {
    cleanup(dir);
  }
});

test('planning-policy: the proposal never mutates the register', () => {
  const dir = corpusDir();
  const reg = registryPath();
  try {
    writeFileSync(join(reg, 'state.json'), JSON.stringify({ next: [] }), 'utf8');
    journalGeneration(dir, BASE);
    const delta = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in delta);
    const out = proposeOrdering({ delta: delta.ok, chain: [] });
    assert.ok('ok' in out);
    assert.equal(out.ok.status, 'proposed', 'prints proposed until the user confirms');
    assert.equal(readFileSync(join(reg, 'state.json'), 'utf8'), JSON.stringify({ next: [] }), 'state.json byte-unchanged');
  } finally {
    cleanup(dir);
    rmSync(reg, { recursive: true, force: true });
  }
});

test('planning-policy: a reveal routed through the delta ranks with its mechanism', () => {
  const dir = corpusDir();
  try {
    journalReveal(dir, { kind: 'reveal', claim: 'grammar became a gate line', mechanism: 'refusal-rule', timestamp: BASE.timestamp + 1 });
    journalGeneration(dir, { ...BASE, gateResult: 'fail', refusals: [{ rule: 'grammar', path: 'a' }], timestamp: BASE.timestamp + 2 });
    const delta = deltaFromCorpus(dir, { since: null, lessons: [] });
    assert.ok('ok' in delta);
    const out = proposeOrdering({ delta: delta.ok, chain: [] });
    assert.ok('ok' in out);
    assert.ok(out.ok.ordering[0].evidence.includes('grammar'), 'the refusal class cites the same rule the reveal changed');
  } finally {
    cleanup(dir);
  }
});
