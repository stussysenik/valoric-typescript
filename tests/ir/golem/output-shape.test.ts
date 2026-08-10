//! IR-6 gate: the model loop's output contract is unchanged. `propose` and
//! `proposeApp` still emit flat `State` (the fixed-grammar path→record map the
//! prompt specifies); the canonical converter (IR-1) is applied to that output
//! before it reaches the emitter. No change to the model's prompt or provider
//! contract — verified by running the real (tape-backed, offline) propose path
//! and confirming its forward diff is State-shaped and converts through `toApp`.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { toApp } from '../../../ts/ir/toApp.ts';
import { propose, proposeApp, FROZEN_PROMPTS } from '../../../ts/golem/index.ts';

function isStateShaped(value: unknown): value is Record<string, Record<string, number>> {
  if (typeof value !== 'object' || value === null) return false;
  for (const [path, fields] of Object.entries(value as Record<string, unknown>)) {
    if (typeof path !== 'string' || typeof fields === 'object' || fields === null) return false;
    for (const v of Object.entries(fields as Record<string, unknown>)) {
      if (typeof v[1] !== 'number') return false; // field values are integers
    }
  }
  return true;
}

test('IR-6: propose emits flat State; toApp(propose(...)) succeeds on the golden prompts', async () => {
  // No API key in the gate environment → deterministic tape fallback (the
  // isTestProcess guard also neutralizes .env.local). propose is async but
  // offline and side-effect free here.
  for (const prompt of FROZEN_PROMPTS) {
    const op = await propose(prompt, {});
    assert.ok(isStateShaped(op.fwd), `propose("${prompt}") forward diff is State-shaped`);
    const app = toApp(op.fwd);
    assert.ok(
      !(app instanceof Error),
      `toApp succeeds on propose("${prompt}") output — the converter bridges the model loop`,
    );
  }
});

test('IR-6: proposeApp emits flat State for a generative brief', async () => {
  const brief = {
    archetype: 'counter',
    derivation: { kind: 'blank' as const, source: 'ir-6 gate' },
    description: 'a counter with one button that adds one',
    design: { theme: 'light' as const, responsive: [320, 768, 1280] },
    refusals: [],
    budget: { maxEvents: 8, maxComponents: 4 },
  };
  const op = await proposeApp(brief);
  assert.ok(isStateShaped(op.fwd), 'proposeApp forward diff is State-shaped');
  const app = toApp(op.fwd);
  assert.ok(!(app instanceof Error), 'toApp succeeds on proposeApp output');
});
