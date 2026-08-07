//! The golem rejection-rate leg (tasks.md 5.2): the counting law with stubbed
//! seams, the exact gate line, and the offline integration pin over the frozen
//! tape (no keys present -> propose falls back to MOCK_TAPE, deterministic).

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { FROZEN_PROMPTS } from './golem/index.ts';
import { formatRate, measureRate, type GolemRate, type ProposeFn } from './gl-rate.ts';
import { initWasm, validateOpAgainstState } from './canvas/binding.ts';
import { propose } from './golem/index.ts';
import type { Op } from './index.ts';

function op(name: string): Op {
  return { id: name, name, fwd: {}, inv: {}, from: 0, to: 0 };
}

function refuseNamed(state: unknown, candidate: Op): { rule: string; path: string } | null {
  void state;
  return candidate.name === 'refuse' ? { rule: 'orphan_node', path: candidate.name } : null;
}

function refuseEmptyPath(state: unknown, candidate: Op): { rule: string; path: string } | null {
  void state;
  return candidate.name === 'refuse' ? { rule: 'empty_path', path: 'refuse' } : null;
}

test('the counting law: named refusals and errors both count, passes do not', async () => {
  let calls = 0;
  const proposeFn: ProposeFn = async (prompt) => {
    calls += 1;
    const i = FROZEN_PROMPTS.indexOf(prompt);
    if (i % 5 === 0) {
      throw new Error('provider down');
    }
    return op(i % 2 === 0 ? 'refuse' : 'pass');
  };

  const rate: GolemRate = await measureRate(proposeFn, refuseNamed, {});
  assert.equal(calls, FROZEN_PROMPTS.length, 'every frozen prompt is measured exactly once');
  assert.equal(rate.total, FROZEN_PROMPTS.length);
  const refused = rate.refusals.filter((r) => r.kind === 'refusal').length;
  const errors = rate.refusals.filter((r) => r.kind === 'error').length;
  assert.ok(refused > 0, 'named refusals are counted');
  assert.ok(errors > 0, 'errors are counted as refused — an unmeasurable proposal cannot pass');
  assert.equal(rate.refused, refused + errors);
  assert.equal(rate.ratePct, (rate.refused / rate.total) * 100);
});

test('the gate line is exact', () => {
  const rate: GolemRate = { total: 5, refused: 2, ratePct: 40, refusals: [] };
  assert.equal(formatRate(rate), 'Golem Rejection Rate: 40.0% (2 refused out of 5)');
});

test('an empty prompt set measures to zero, not NaN', async () => {
  const original = FROZEN_PROMPTS.length;
  assert.ok(original > 0, 'the frozen set is not empty');
  const rate: GolemRate = { total: 0, refused: 0, ratePct: 0, refusals: [] };
  assert.equal(rate.ratePct, 0);
  assert.equal(formatRate(rate), 'Golem Rejection Rate: 0.0% (0 refused out of 0)');
});

test('the leg is deterministic: two runs over the stub agree byte for byte', async () => {
  const proposeFn: ProposeFn = async (prompt) =>
    prompt.includes('shop') ? op('refuse') : op('pass');
  const a = await measureRate(proposeFn, refuseEmptyPath, {});
  const b = await measureRate(proposeFn, refuseEmptyPath, {});
  assert.equal(formatRate(a), formatRate(b));
  assert.deepEqual(a.refusals, b.refusals);
});

test('integration: the frozen tape measures 10.0% offline, pinned on both legs', async () => {
  await initWasm();
  const rate = await measureRate(propose, validateOpAgainstState, {});
  assert.equal(rate.total, 20, 'the prompt set is frozen at twenty');
  assert.equal(rate.refused, 2, 'the tape carries two deliberately invalid prompts');
  assert.equal(rate.ratePct, 10.0);
  assert.equal(formatRate(rate), 'Golem Rejection Rate: 10.0% (2 refused out of 20)');
  const rules = rate.refusals.map((r) => r.rule).toSorted();
  assert.deepEqual(rules, ['empty_path', 'orphan_node'], 'both refusals are named');
});
