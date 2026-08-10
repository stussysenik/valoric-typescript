//! GS-5: the showcase generation journal + verdict slot is deterministic and
//! honest. The mechanical facts (GS-4 reward) are measured; userVerdict is an
//! input defaulting to `pending` (user-owned, never self-certified). The
//! verify script exits 0 even when pending — the gate is mechanical.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { mkdirSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { journalShowcaseGeneration } from '../../ts/showcase/journal.ts';
import { initWasm } from '../../ts/canvas/binding.ts';

const STAMP = 1786215120000;

function freshDir(name: string): string {
  const dir = join(tmpdir(), `valoric-gs5-${name}-${STAMP}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

test('the journal records the mechanical reward and defaults to pending', async () => {
  await initWasm();
  const corpusDir = freshDir('corpus');
  const packetDir = freshDir('packet');
  const result = await journalShowcaseGeneration({ timestamp: STAMP, corpusDir, packetDir, journalToCorpus: true });

  assert.equal(result.record.kind, 'generation');
  assert.equal(result.record.briefId, 'task-board');
  assert.equal(result.record.archetype, 'task-board');
  assert.equal(result.record.userVerdict, 'pending', 'verdict defaults to pending');
  assert.equal(result.record.gateResult, 'pass', '0.0% rate + 0 quality failures pass');
  assert.equal(result.record.mechanical.refused, 0);
  assert.equal(result.record.mechanical.qualityFailed, 0);
  assert.ok(result.record.mechanical.ratePct <= 10.0, 'rate within threshold');
  assert.equal(result.verdict, 'pending');
});

test('the verdict is an input and is never self-certified by the agent', async () => {
  await initWasm();
  const accepted = await journalShowcaseGeneration({
    timestamp: STAMP,
    userVerdict: 'accepted',
    corpusDir: freshDir('corpus-a'),
    packetDir: freshDir('packet-a'),
    journalToCorpus: true,
  });
  assert.equal(accepted.verdict, 'accepted');
  assert.equal(accepted.record.userVerdict, 'accepted');

  const refused = await journalShowcaseGeneration({
    timestamp: STAMP,
    userVerdict: 'refused',
    corpusDir: freshDir('corpus-r'),
    packetDir: freshDir('packet-r'),
    journalToCorpus: true,
  });
  assert.equal(refused.verdict, 'refused');
  assert.equal(refused.record.userVerdict, 'refused');
});

test('a generation is deterministic: same timestamp + verdict = same bytes', async () => {
  await initWasm();
  const a = await journalShowcaseGeneration({
    timestamp: STAMP,
    userVerdict: 'pending',
    corpusDir: freshDir('corpus-d1'),
    packetDir: freshDir('packet-d1'),
    journalToCorpus: true,
  });
  // Re-running with the same inputs must not write a second record (idempotent).
  const b = await journalShowcaseGeneration({
    timestamp: STAMP,
    userVerdict: 'pending',
    journalToCorpus: true,
    corpusDir: a.recordPath!.slice(0, a.recordPath!.lastIndexOf('/')),
    packetDir: a.packetPath.slice(0, a.packetPath.lastIndexOf('/')),
  });
  assert.equal(a.recordPath, b.recordPath, 'one record per generation');
  assert.equal(readFileSync(a.packetPath, 'utf8'), readFileSync(b.packetPath, 'utf8'), 'packet bytes stable');
});

test('the review packet names the mechanical facts and the NOT PROVEN face', async () => {
  await initWasm();
  const result = await journalShowcaseGeneration({
    timestamp: STAMP,
    corpusDir: freshDir('corpus-p'),
    packetDir: freshDir('packet-p'),
  });
  assert.ok(existsSync(result.packetPath), 'packet file written');
  const html = readFileSync(result.packetPath, 'utf8');
  assert.ok(html.includes('USER_VERDICT: pending'), 'packet states the verdict slot');
  assert.ok(html.includes('task-board'), 'packet names the archetype');
  assert.ok(html.includes('Face Law'), 'packet names the NOT PROVEN face law');
  assert.ok(html.includes('MECHANICAL_REWARD') || html.includes('rejection_rate'), 'packet carries the mechanical reward');
});
