//! GS-6: the two-run comparison — the smallest measurement of "does the
//! generation compound" (the dogfood rollout, SR-7.3). Two showcase runs against
//! *different* briefs, both journaled; both must pass the mechanical gate with
//! distinct records. The verdict is user-owned (Face Law §9) — this test asserts
//! the mechanical comparison only.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { journalShowcaseGeneration } from '../../ts/showcase/journal.ts';
import { SHOWCASE_BRIEF, SHOWCASE_BRIEF_B } from '../../ts/golem/brief.ts';
import { SHOWCASE_FROZEN_PROMPTS, SHOWCASE_FROZEN_PROMPTS_B } from '../../ts/golem/index.ts';
import { initWasm } from '../../ts/canvas/binding.ts';

const STAMP = 1786215120000;

function freshDir(name: string): string {
  const dir = join(tmpdir(), `valoric-gs6-${name}-${STAMP}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

test('two runs against different briefs both pass the mechanical gate', async () => {
  await initWasm();
  const corpusDir = freshDir('corpus');
  const packetDir = freshDir('packet');

  const runA = await journalShowcaseGeneration({
    timestamp: STAMP,
    userVerdict: 'pending',
    corpusDir,
    packetDir,
    journalToCorpus: true,
    brief: SHOWCASE_BRIEF,
    model: 'showcase-tape',
    prompts: SHOWCASE_FROZEN_PROMPTS,
  });
  const runB = await journalShowcaseGeneration({
    timestamp: STAMP,
    userVerdict: 'pending',
    corpusDir,
    packetDir,
    journalToCorpus: true,
    brief: SHOWCASE_BRIEF_B,
    model: 'showcase-tape-b',
    prompts: SHOWCASE_FROZEN_PROMPTS_B,
  });

  // Both briefs pass the mechanical gate (0.0% rejection, 0 quality failures).
  assert.equal(runA.record.gateResult, 'pass', 'task-board run passes');
  assert.equal(runB.record.gateResult, 'pass', 'dashboard run passes');
  assert.equal(runA.record.mechanical.refused, 0);
  assert.equal(runB.record.mechanical.refused, 0);
  assert.equal(runA.record.mechanical.qualityFailed, 0);
  assert.equal(runB.record.mechanical.qualityFailed, 0);

  // The two records are distinct — different briefs, different models.
  assert.notEqual(runA.record.briefId, runB.record.briefId, 'briefs differ');
  assert.notEqual(runA.record.model, runB.record.model, 'models differ');
  assert.notEqual(runA.recordPath, runB.recordPath, 'two distinct corpus records');
});

test('the second brief exercises a distinct archetype and prompt set', () => {
  assert.notEqual(SHOWCASE_BRIEF.archetype, SHOWCASE_BRIEF_B.archetype);
  assert.notDeepEqual(SHOWCASE_FROZEN_PROMPTS, SHOWCASE_FROZEN_PROMPTS_B, 'frozen prompt sets differ');
});
