//! Lane: corpus-journal (openspec/changes/agentic-loop/, batch 1). Every
//! generation and every conversation reveal writes one deterministic
//! record, mechanically; a reveal that names no mechanism refuses with
//! zero bytes. Maps every round-trip clause of specs/corpus-journal/spec.md
//! to an assertion. The gate: `node --test tasks/corpus/test-journal.mjs`.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  journalGeneration,
  journalReveal,
  readCorpus,
  foldCorpus,
  parseRecord,
  fileNameOf,
  MECHANISMS,
} from './journal.mjs';

function corpusDir() {
  const dir = mkdtempSync(join(tmpdir(), 'corpus-journal-'));
  return dir;
}

function cleanup(dir) {
  rmSync(dir, { recursive: true, force: true });
}

const GENERATION = {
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

test('corpus-journal: a generation journals one record, byte-deterministically', () => {
  const dir = corpusDir();
  try {
    const first = journalGeneration(dir, GENERATION);
    assert.ok('ok' in first);
    const second = journalGeneration(dir, GENERATION);
    assert.ok('ok' in second);
    const { records } = readCorpus(dir);
    assert.equal(records.length, 1, 'idempotent: an identical record appends once');
    const record = records[0];
    assert.equal(record.kind, 'generation');
    assert.equal(record.gateResult, 'pass');
    assert.equal(record.userVerdict, 'pending', 'userVerdict defaults to pending');
    const file = readFileSync(join(dir, fileNameOf(GENERATION)), 'utf8');
    const reparsed = parseRecord(file);
    assert.ok('ok' in reparsed);
    assert.equal(JSON.stringify(record), JSON.stringify(reparsed.ok), 'the record round-trips to identical fields');
  } finally {
    cleanup(dir);
  }
});

test('corpus-journal: a refused generation journals named refusals, never a bare count', () => {
  const dir = corpusDir();
  try {
    const out = journalGeneration(dir, {
      ...GENERATION,
      gateResult: 'fail',
      refusals: [
        { rule: 'grammar', path: 'expr/layout/0' },
        { rule: 'depth', path: 'template/hero-01' },
      ],
    });
    assert.ok('ok' in out);
    const { records } = readCorpus(dir);
    assert.equal(records[0].refusals.length, 2);
    assert.equal(records[0].refusals[0].rule, 'grammar');
    assert.equal(records[0].refusals[0].path, 'expr/layout/0');
  } finally {
    cleanup(dir);
  }
});

test('corpus-journal: a reveal with a mechanism journals with kind reveal', () => {
  const dir = corpusDir();
  try {
    const out = journalReveal(dir, {
      kind: 'reveal',
      claim: 'the settle probe needs a second snapshot',
      mechanism: 'gate',
      timestamp: 1723123457000,
    });
    assert.ok('ok' in out);
    const { records } = readCorpus(dir);
    assert.equal(records.length, 1);
    assert.equal(records[0].kind, 'reveal');
    assert.equal(records[0].mechanism, 'gate');
    assert.ok(MECHANISMS.includes(records[0].mechanism));
  } finally {
    cleanup(dir);
  }
});

test('corpus-journal: a reveal without a mechanism refuses with zero bytes', () => {
  const dir = corpusDir();
  try {
    const out = journalReveal(dir, {
      kind: 'reveal',
      claim: 'a session folded this as prose',
      timestamp: 1723123458000,
    });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'loop_unmechanized');
    assert.equal(out.bytesAppended, 0, 'zero bytes appended');
    const { records } = readCorpus(dir);
    assert.equal(records.length, 0);
  } finally {
    cleanup(dir);
  }
});

test('corpus-journal: an unknown kind refuses by name', () => {
  const dir = corpusDir();
  try {
    const out = journalGeneration(dir, { ...GENERATION, kind: 'observation' });
    assert.ok('refusal' in out);
    assert.equal(out.refusal, 'loop_unknown_kind');
    assert.equal(out.bytesAppended, 0);
  } finally {
    cleanup(dir);
  }
});

test('corpus-journal: an unreadable record refuses by name', () => {
  const dir = corpusDir();
  try {
    writeFileSync(join(dir, 'garbage.json'), '{not json', 'utf8');
    const { records, unreadable } = readCorpus(dir);
    assert.equal(records.length, 0);
    assert.equal(unreadable.length, 1);
    assert.equal(unreadable[0].refusal, 'loop_unreadable');
  } finally {
    cleanup(dir);
  }
});

test('corpus-journal: the same inputs produce identical bytes twice', () => {
  const dir = corpusDir();
  try {
    const out = journalGeneration(dir, GENERATION);
    assert.ok('ok' in out);
    const firstBytes = readFileSync(out.ok.path, 'utf8');
    const second = journalGeneration(dir, GENERATION);
    assert.ok('ok' in second);
    const secondBytes = readFileSync(second.ok.path, 'utf8');
    assert.equal(firstBytes, secondBytes, 'byte determinism');
  } finally {
    cleanup(dir);
  }
});

test('corpus-journal: the fold counts per kind, per mechanism, per verdict', () => {
  const dir = corpusDir();
  try {
    journalGeneration(dir, GENERATION);
    journalGeneration(dir, { ...GENERATION, gateResult: 'fail', refusals: [{ rule: 'depth', path: 'x' }], timestamp: GENERATION.timestamp + 1 });
    journalReveal(dir, { kind: 'reveal', claim: 'a gate turned prose into a verdict', mechanism: 'gate', timestamp: GENERATION.timestamp + 2 });
    const fold = foldCorpus(dir);
    assert.ok('ok' in fold);
    assert.equal(fold.ok.total, 3);
    assert.deepEqual(fold.ok.perKind, { generation: 2, reveal: 1 });
    assert.deepEqual(fold.ok.perMechanism, { gate: 1 });
    assert.deepEqual(fold.ok.perVerdict, { pending: 2 }, 'two generations pending, the reveal carries no verdict');
    const { records } = readCorpus(dir);
    assert.equal(records.length, 3);
    for (const record of records) {
      const reparsed = parseRecord(JSON.stringify(record) + '\n');
      assert.ok('ok' in reparsed);
      assert.deepEqual(record, reparsed.ok, 'every record parses back to the same fields');
    }
  } finally {
    cleanup(dir);
  }
});
