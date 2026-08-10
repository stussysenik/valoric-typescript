//! GS-4: the mechanical reward is measurable, deterministic, and honest.
//!
//! Runs in a test process: isTestProcess() holds, so `propose` stays keyless and
//! falls back to the showcase MOCK_TAPE — the two legs pin to a known baseline
//! with no live API. The depth/component-count gate is exercised by hand-built
//  States (via a stub proposer) so the measurement law is proved offline.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { measureShowcaseReward, formatReward, type ShowcaseReward } from '../../ts/showcase/reward.ts';
import { SHOWCASE_FROZEN_PROMPTS } from '../../ts/golem/index.ts';
import { initWasm, validateOpAgainstState } from '../../ts/canvas/binding.ts';
import type { Op, State } from '../../ts/index.ts';
import type { ProposeFn } from '../../ts/gl-rate.ts';

const THRESHOLDS = { maxRejectionRate: 10.0, minDepth: 3, minComponents: 4, maxComponents: 24 };

function op(fwd: Op['fwd']): Op {
  return { id: 'x', name: 'x', fwd, inv: {}, from: 0, to: 0 };
}

// A depth-3, 4-component app (root NStack -> child NStack -> grandchild NText,
// plus a sibling NText). Meets minDepth=3 and minComponents=4.
const GOOD_STATE: State = {
  'meta/version': { major: 0, minor: 1, patch: 0 },
  'app': { kind: 0, dir: 1, gap: 2 },
  'app/list': { kind: 0 },
  'app/list/item': { kind: 1 },
  'app/count': { kind: 1 },
};

// Depth-1, 1-component app — fails the minDepth + minComponents gate.
const FLAT_STATE: State = {
  'meta/version': { major: 0, minor: 1, patch: 0 },
  'app': { kind: 1 },
};

test('integration: the showcase tape measures 0.0% rejection, all pass quality', async () => {
  await initWasm();
  const reward = await measureShowcaseReward();
  assert.equal(reward.total, SHOWCASE_FROZEN_PROMPTS.length, 'every showcase prompt measured');
  assert.equal(reward.refused, 0, 'the showcase tape carries no invalid prompts');
  assert.equal(reward.ratePct, 0.0, 'baseline rejection rate is zero');
  assert.equal(reward.qualityFailed, 0, 'every accepted app meets depth + component bounds');
  assert.equal(reward.passed, reward.total, 'all showcase prompts pass both legs');
  assert.equal(
    formatReward(reward),
    `MECHANICAL_REWARD: ${reward.total}/${reward.total} PASS, rejection_rate=0.0%`,
    'the gate line is exact',
  );
});

test('the quality gate counts depth/component failures, not passes', async () => {
  // Exactly one showcase prompt is shallow (FLAT_STATE); the rest are GOOD_STATE.
  const shallowPrompt = SHOWCASE_FROZEN_PROMPTS[2];
  const proposeFn: ProposeFn = async (prompt) =>
    prompt === shallowPrompt ? op(FLAT_STATE) : op(GOOD_STATE);

  const reward: ShowcaseReward = await measureShowcaseReward(proposeFn, THRESHOLDS);
  assert.equal(reward.total, SHOWCASE_FROZEN_PROMPTS.length);
  assert.equal(reward.refused, 0, 'neither stub prompt is rejected by validateOpAgainstState');
  // One prompt matches 'flat' -> its app fails the depth/component gate.
  assert.equal(reward.qualityFailed, 1, 'the shallow app is counted as a quality failure');
  assert.equal(reward.passed, reward.total - 1, 'only the good-depth app passes');
});

test('the gate line format is stable across values', () => {
  const r: ShowcaseReward = { total: 6, passed: 5, refused: 0, qualityFailed: 1, ratePct: 0.0 };
  assert.equal(formatReward(r), 'MECHANICAL_REWARD: 5/6 PASS, rejection_rate=0.0%');
});
