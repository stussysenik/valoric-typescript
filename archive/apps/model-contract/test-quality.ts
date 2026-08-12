//! apps/model-contract/test-quality.ts — the user-boundary quality gate
//! (model-contract task 6.1). The falsifiable claim: the artifact from the
//! staged loop renders at 320, 768, and 1440 without primary-content clipping,
//! its primary interaction works (a click on the button lights the order count
//! through the live wire), publish twice is byte-identical, reopen folds to
//! the published state, and the machine-checkable interaction descriptor from
//! the frozen corpus is honored. All pure — no serve, no browser, no GUI; the
//! visual verdict is printed NOT PROVEN and stays the user's.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { initWasm, foldEvents } from '../../ts/canvas/binding.ts';
import { validateState, type State } from '../../ts/index.ts';
import { MOCK_TAPE } from '../../ts/golem/index.ts';
import { memoryPersistIo } from '../../ts/persist.ts';
import { runModelLoop, type LoopInput } from './live-loop.ts';
import { evaluateArtifact, evaluateInteraction, publishRefusalRule, QUALITY_DOCUMENT, QUALITY_WIDTHS } from './quality.ts';
import { findBrief } from './corpus.ts';
import { BEHAVIOR, BEHAVIOR_BAD, BRIEF, LANDING_PLAN, ORDER, PREFLIGHT, stagedProvider } from './tape.ts';

const DESCRIPTOR = findBrief('landing-06')!.expected.primaryInteraction;

function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

/** Build the full quality artifact the way the staged loop does: run the
 * offline loop on the fixture brief and return its report. */
async function loopedArtifact(): Promise<ReturnType<typeof runModelLoop>> {
  await initWasm();
  const tape = stagedProvider({ first: BEHAVIOR_BAD, repair: BEHAVIOR, refusals: 1 });
  const input: LoopInput = {
    workOrder: ORDER,
    brief: BRIEF,
    target: 'react',
    store: memoryPersistIo(),
    clock: ticker(),
    humanAccept: () => ({ accepted: true }),
    provider: {
      propose: async (request) => (request.stage === 'publish-preflight' ? JSON.stringify(PREFLIGHT) : tape.provider.propose(request)),
    },
  };
  return runModelLoop(input);
}

test('quality: the looped artifact PASSES structure, widths, interaction, publish, reopen', async () => {
  await initWasm();
  const report = await loopedArtifact();
  assert.ok(report.artifact !== null, 'the loop produced an artifact');
  assert.ok(report.state !== null, 'the loop produced a folded state');
  const verdict = evaluateArtifact(report.state!, DESCRIPTOR, { log: report.log, artifact: report.artifact! });
  assert.equal(verdict.verdict, 'PASS', 'the artifact passes the quality gate');
  for (const width of QUALITY_WIDTHS) {
    assert.equal(verdict.widths[width], true, `renders at ${width} without clipping`);
  }
  assert.equal(verdict.interaction, true, 'the order button lights the count');
  assert.ok(verdict.interactionDetail.includes('btn/order'), 'the interaction detail names the button');
  assert.equal(verdict.publishDeterministic, true, 'publish twice is byte-identical');
  assert.equal(verdict.reopenFolds, true, 'reopen folds to the published state');
  assert.ok(verdict.notProven.some((line) => line.includes('user\'s')), 'the visual verdict stays the user\'s');
});

test('quality: the looped artifact evidences the LANDING_PLAN when the plan is supplied', async () => {
  await initWasm();
  const report = await loopedArtifact();
  assert.ok(report.artifact !== null, 'the loop produced an artifact');
  assert.ok(report.state !== null, 'the loop produced a folded state');
  const verdict = evaluateArtifact(report.state!, DESCRIPTOR, { log: report.log, artifact: report.artifact! }, LANDING_PLAN);
  assert.equal(verdict.planPresent, true, 'the plan is present in the verdict');
  assert.deepEqual(verdict.planEvidence, [], 'every planned region, action, and state is evidenced');
  assert.deepEqual(verdict.runtimeRefusals, [], 'the runtime evaluation passes at every plan width');
  assert.equal(verdict.verdict, 'PASS', 'a fold evidencing the plan still passes');
});

test('quality: a fold missing a planned state refuses artifact_state_missing, never a silent pass', async () => {
  await initWasm();
  const report = await loopedArtifact();
  assert.ok(report.artifact !== null, 'the loop produced an artifact');
  const stripped: State = structuredClone(QUALITY_DOCUMENT);
  delete (stripped as Record<string, Record<string, number>>)['shop']!['ordered'];
  const verdict = evaluateArtifact(stripped, DESCRIPTOR, { log: report.log, artifact: report.artifact! }, LANDING_PLAN);
  assert.equal(verdict.verdict, 'FAIL', 'a fold without the planned state refuses');
  assert.ok(
    verdict.planEvidence.some((r) => r.rule === 'artifact_state_missing'),
    'the refusal names the plan state rule',
  );
});

test('quality: the quality fixture folds to the loop state and is grammar-valid', async () => {
  await initWasm();
  const report = await loopedArtifact();
  assert.deepEqual(report.state, QUALITY_DOCUMENT, 'the fixture is the exact fold');
  assert.equal(validateState(QUALITY_DOCUMENT), null, 'the fixture is grammar-valid');
});

test('quality: an unsatisfiable width fails the gate with a named refusal, not a crash', async () => {
  await initWasm();
  const report = await loopedArtifact();
  const broken: State = { ...QUALITY_DOCUMENT, 'layout:shop': { min_w: 400, max_w: 1200, inset_l: 20, inset_r: 20 } };
  const verdict = evaluateArtifact(broken, DESCRIPTOR, { log: report.log, artifact: report.artifact! });
  assert.equal(verdict.verdict, 'FAIL', 'clipping fails the gate');
  assert.equal(verdict.widths[320], false, 'the phone width refuses');
  assert.ok(
    verdict.widthRefusals.some((r) => r.rule === 'layout_constraint_unsatisfiable' && r.path === 'layout:shop'),
    'the refusal names the constraint and path',
  );
  assert.equal(verdict.publishRefusal?.rule, 'publish_preview_drift', 'the diverged preview refuses by name');
});

test('quality: the interaction vocabulary checks honest artifacts and refuses dishonest ones', async () => {
  await initWasm();
  const switchCheck = evaluateInteraction(QUALITY_DOCUMENT, DESCRIPTOR);
  assert.equal(switchCheck.works, true, 'the switch works on the fixture');

  const staticCheck = evaluateInteraction(QUALITY_DOCUMENT, { kind: 'static' });
  assert.equal(staticCheck.works, false, 'a wired document is not honestly static');

  const counter = MOCK_TAPE['a counter with one button that adds one']!;
  const incrementCheck = evaluateInteraction(counter, { kind: 'increment', field: 'count.x' });
  assert.equal(incrementCheck.works, true, 'the counter tape declares its add-one expression');
});

test('quality: publish and reopen hold on the looped artifact bytes', async () => {
  await initWasm();
  const report = await loopedArtifact();
  const verdict = evaluateArtifact(report.state!, DESCRIPTOR, { log: report.log, artifact: report.artifact! });
  assert.equal(foldEvents(report.log) !== null, true, 'the log folds');
  assert.equal(verdict.reopenFolds, true, 'reopen folds to the published state');
});

test('quality: a non-seam publish error never poses as a rule (publish_refused fallback)', () => {
  assert.equal(publishRefusalRule(new Error('publish_preview_drift')), 'publish_preview_drift', 'a seam name passes through');
  assert.equal(publishRefusalRule(new Error('internal: cannot read of undefined')), 'publish_refused', 'an internal error never leaks its message as a rule');
  assert.equal(publishRefusalRule('a thrown string'), 'publish_refused', 'a non-Error throw refuses with the fallback');
  assert.equal(publishRefusalRule(null), 'publish_refused', 'an unknown throw refuses with the fallback');
});
