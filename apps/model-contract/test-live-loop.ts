//! apps/model-contract/test-live-loop.ts — the staged-loop gate (model-contract
//! task 5.1). The falsifiable claim: one natural-language brief walks structure
//! -> content -> design -> behavior -> review -> publish -> reopen as staged
//! proposals with a human acceptance at every mutating boundary; a refused
//! proposal appends zero bytes and starts the bounded repair loop (never an
//! identical packet, capped by budget); a human refusal stops the loop with
//! the refusal recorded; the gate refuses BEFORE the provider call on a
//! missing work-order field, a spent budget, a passed deadline, or a `never`
//! approval boundary; publish is deterministic and reopen folds to the same
//! state; and the run ends with one return-to-review packet and exactly one
//! recommended next action. The tape is the offline fixture — no live provider
//! runs, and no tape result is counted as live evidence.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { initWasm, foldEvents } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { memoryPersistIo } from '../../ts/persist.ts';
import { unpackPublishArtifact } from '../../ts/publish.ts';
import { runModelLoop, type LoopInput } from './live-loop.ts';
import { QUALITY_DOCUMENT } from './quality.ts';
import type { AppPlan } from './plan.ts';
import type { Provider } from './provider.ts';
import {
  ARTIFACT_REGION_MISSING,
  BRIEF_UNPLANNED,
  MODEL_APPROVAL_NEVER,
  MODEL_BUDGET_EXHAUSTED,
  MODEL_DEADLINE_PASSED,
  MODEL_REPEAT_PROPOSAL,
  MODEL_SCOPE_REFUSAL,
  MODEL_STAGE_ORDER,
  MODEL_WORK_ORDER_INCOMPLETE,
  PROVIDER_DOWN,
  REPAIR_EXHAUSTED,
} from './refusals.ts';

import { BEHAVIOR, BEHAVIOR_BAD, BEHAVIOR_SCOPE, BRIEF, CONTENT, DESIGN, LANDING_PLAN, ORDER, PREFLIGHT, STRUCTURE, stagedProvider } from './tape.ts';
import type { WorkOrder } from './work-order.ts';

function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

function input(overrides: Partial<LoopInput> = {}): LoopInput {
  const tape = stagedProvider({ first: BEHAVIOR_BAD, repair: BEHAVIOR, refusals: 1 });
  return {
    workOrder: ORDER,
    brief: BRIEF,
    target: 'react',
    store: memoryPersistIo(),
    clock: ticker(),
    humanAccept: () => ({ accepted: true }),
    provider: tape.provider,
    ...overrides,
  };
}

function sortKeys(value: unknown): unknown {
  return typeof value !== 'object' || value === null
    ? value
    : Array.isArray(value)
      ? value.map(sortKeys)
      : Object.fromEntries(Object.keys(value as Record<string, unknown>).toSorted().map((k) => [k, sortKeys((value as Record<string, unknown>)[k])]));
}

function statesEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b));
}

test('model loop: one brief walks all five sessions and publishes deterministically', async () => {
  await initWasm();
  const report = await runModelLoop(input());
  assert.deepEqual(
    report.stages.map((s) => s.stage),
    ['structure', 'content', 'design', 'behavior', 'publish-preflight'],
    'the loop walks structure -> content -> design -> behavior -> preflight',
  );
  assert.ok(report.stages.every((s) => s.accepted), 'every stage accepts');
  assert.equal(report.publishDeterministic, true, 'publish is deterministic');
  assert.equal(report.reopenFolds, true, 'reopen folds to the published state');
  assert.ok(report.plan !== null, 'the structure session produced a plan');
  assert.equal(report.plan!.actions[0]!.name, 'place-order', 'the plan names the primary action');
  assert.ok(report.returnToReview.evidence.some((line) => line.includes('application plan')), 'the run records the plan in evidence');
  assert.ok(report.artifact !== null, 'an artifact exists');
  const unpacked = unpackPublishArtifact(report.artifact!);
  assert.ok(statesEqual(foldEvents(unpacked.log), report.state), 'the artifact reopens to the folded state');
  assert.ok(statesEqual(report.state, QUALITY_DOCUMENT), 'the final fold equals the frozen generated contract');
  assert.equal(validateState(report.state!), null, 'the final state is grammar-valid');
  assert.ok(!report.log.includes('missing.x'), 'the refused attempt journaled zero bytes');
  assert.ok(report.cost.costUsd > 0, 'the run bills its tokens');
  assert.ok(report.repairTicks !== null && report.repairTicks >= 1, 'the bad behavior packet repaired within the measured budget');
  assert.equal(report.repairIsCheaperThanManual, true, 'repair beats the manual baseline');
});

test('model loop: the plan threads into every request and report; every packet echoes the same plan', async () => {
  await initWasm();
  const seen: (AppPlan | null)[] = [];
  const byStage: Record<string, unknown> = { structure: STRUCTURE, content: CONTENT, design: DESIGN, behavior: BEHAVIOR };
  const planTracking: Provider = {
    propose: (request) => {
      seen.push(request.plan);
      if (request.stage === 'structure') return JSON.stringify({ ...STRUCTURE, plan: request.plan ?? LANDING_PLAN });
      if (request.stage === 'publish-preflight') return JSON.stringify({ ...PREFLIGHT, plan: request.plan });
      const packet = byStage[request.stage as keyof typeof byStage];
      if (packet === undefined) throw new Error(`unexpected stage ${request.stage}`);
      return JSON.stringify({ ...(packet as object), plan: request.plan });
    },
  };
  const tape = stagedProvider({ first: BEHAVIOR_BAD, repair: BEHAVIOR, refusals: 1 });
  const report = await runModelLoop(input({ provider: planTracking }));
  assert.ok(report.plan !== null, 'the structure packet produces the plan');
  assert.deepEqual(report.plan, LANDING_PLAN, 'the report carries the same plan the structure produced');
  assert.equal(seen[0], null, 'the structure request arrives unplanned');
  assert.ok(seen.slice(1).every((p) => p !== null && p.regions.length === 3), 'every later request receives the same threaded plan');
  assert.equal(seen.length, 5, 'every stage request carries the threaded plan field');

  const withPlan = await runModelLoop(input({ provider: tape.provider }));
  assert.ok(withPlan.plan !== null, 'the tape structure packet produces the plan');
  assert.deepEqual(withPlan.plan, LANDING_PLAN, 'the report carries the same plan the tape produced');
});

test('model loop: an unplanned structure packet refuses brief_unplanned and repairs', async () => {
  await initWasm();
  let structureCalls = 0;
  const byStage: Record<string, unknown> = { structure: STRUCTURE, content: CONTENT, design: DESIGN, behavior: BEHAVIOR };
  const unplanned: Provider = {
    propose: (request) => {
      if (request.stage === 'structure' || request.stage === 'repair') {
        structureCalls += 1;
        return JSON.stringify({ ...STRUCTURE, id: `tape:unplanned:${request.stage}`, stage: request.stage, plan: null });
      }
      const packet = byStage[request.stage as keyof typeof byStage];
      if (packet === undefined) throw new Error(`unexpected stage ${request.stage}`);
      return JSON.stringify({ ...(packet as object), plan: request.plan });
    },
  };
  const report = await runModelLoop(input({ provider: unplanned }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === BRIEF_UNPLANNED && r.refusal.path === 'plan'), 'the unplanned structure refuses by name');
  assert.ok(structureCalls >= 2, 'the repair loop asks again');
  assert.ok(
    report.refusals.some((r) => r.refusal.rule === REPAIR_EXHAUSTED || r.refusal.rule === MODEL_REPEAT_PROPOSAL),
    'the unplanned packet bounds the repair loop, never a silent default',
  );
  assert.equal(report.artifact, null, 'nothing publishes without a plan');
});

test('model loop: a fold that misses a planned region refuses artifact_region_missing before any artifact byte', async () => {
  await initWasm();
  const byStage: Record<string, unknown> = { structure: STRUCTURE, content: CONTENT, design: DESIGN, behavior: BEHAVIOR };
  const phantom: Provider = {
    propose: (request) => {
      if (request.stage === 'structure') {
        return JSON.stringify({
          ...STRUCTURE,
          plan: { ...LANDING_PLAN, regions: [...LANDING_PLAN.regions, { name: 'footer', path: 'footer', responsibility: 'the footer' }] },
        });
      }
      const packet = byStage[request.stage as keyof typeof byStage];
      if (packet === undefined) throw new Error(`unexpected stage ${request.stage}`);
      return JSON.stringify({ ...(packet as object), plan: request.plan });
    },
  };
  const report = await runModelLoop(input({ provider: phantom }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === ARTIFACT_REGION_MISSING && r.refusal.path === 'footer'), 'the missing region refuses by name');
  assert.equal(report.artifact, null, 'zero artifact bytes behind a refused publish');
  assert.equal(report.publishDeterministic, false, 'no publish ran');
});

test('model loop: an over-budget brief refuses before the provider call', async () => {
  await initWasm();
  let calls = 0;
  const report = await runModelLoop(input({
    brief: Array.from({ length: 1_201 }, () => 'word').join(' '),
    provider: { propose: () => { calls += 1; return ''; } },
  }));
  assert.equal(calls, 0, 'the provider is not called for an invalid brief');
  assert.equal(report.artifact, null, 'an invalid brief cannot publish');
  assert.ok(report.refusals.some((r) => r.refusal.rule === 'brief_too_long'), 'the refusal names the brief boundary');
});

test('model loop: the refused behavior packet names its rule and path in provenance', async () => {
  await initWasm();
  const report = await runModelLoop(input());
  assert.ok(report.refusals.some((r) => r.refusal.rule === 'orphan_wire' && r.refusal.path === 'wire:btn/order.pressed->missing.x'), 'the refusal names rule and path');
  assert.equal(
    report.returnToReview.nextAction,
    'repair the refusal orphan_wire (bounded by budget.maxRetries), or refuse it explicitly',
    'exactly one next action',
  );
  assert.ok(report.returnToReview.evidence.length >= 4, 'evidence covers the accepted sessions');
  assert.deepEqual(report.returnToReview.unresolved, [], 'no unresolved questions on the happy path');
});

test('model loop: a human refusal stops the loop, zero bytes after it', async () => {
  await initWasm();
  const report = await runModelLoop(
    input({
      humanAccept: (stage, _packet, _head) =>
        stage === 'design' ? { accepted: false, reason: 'too crowded on a phone' } : { accepted: true },
    }),
  );
  assert.deepEqual(
    report.stages.map((s) => s.stage),
    ['structure', 'content', 'design'],
    'the loop stops at the refused stage',
  );
  assert.equal(report.stages[2]!.accepted, false, 'the design stage refused');
  assert.equal(report.artifact, null, 'nothing publishes');
  assert.equal(report.publishDeterministic, false, 'no publish ran');
  assert.ok(
    report.refusals.some((r) => r.refusal.rule === 'human_refused' && r.reason.includes('too crowded')),
    'the refusal records the packet id and the human reason',
  );
  assert.ok(report.log.includes('hours'), 'the accepted prefix is in the log');
  assert.ok(!report.log.includes('min_w'), 'the refused design packet journaled zero bytes');
  assert.equal(
    report.returnToReview.nextAction,
    'resume from the named document head and run the next staged proposal',
    'a human refusal resumes the loop',
  );
  assert.ok(report.returnToReview.unresolved.some((line) => line.includes('too crowded')), 'the reason is unresolved');
});

test('model loop: a repair that repeats the identical packet refuses model_repeat_proposal with zero bytes', async () => {
  await initWasm();
  const tape = stagedProvider({ first: BEHAVIOR_BAD, repair: BEHAVIOR_BAD, refusals: 1 });
  const report = await runModelLoop(input({ provider: tape.provider }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === MODEL_REPEAT_PROPOSAL), 'the identical retry refuses by name');
  assert.equal(report.log.includes('missing.x'), false, 'zero bytes journaled');
  assert.equal(report.artifact, null, 'no artifact');
  assert.equal(
    report.returnToReview.nextAction,
    're-run repair with a different packet, bounded by budget.maxRetries',
    'the next action is the different packet',
  );
});

test('model loop: repair is bounded — exhausted retries stop with repair_exhausted', async () => {
  await initWasm();
  const report = await runModelLoop(input({ workOrder: { ...ORDER, budget: { ...ORDER.budget, maxRetries: 0 } } }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === REPAIR_EXHAUSTED), 'no retries means repair_exhausted');
  assert.equal(report.artifact, null, 'no artifact');
});

test('model loop: the gate refuses BEFORE the provider call on budget, deadline, boundary, and order', async () => {
  await initWasm();
  let calls = 0;
  const countingProvider = { propose: async () => (calls += 1) && '{}' };

  // Budget: the first session spends (0.0004), the next session's gate
  // refuses BEFORE its provider call — the ceiling binds, not the parse.
  const tapeBudget = stagedProvider({ first: BEHAVIOR_BAD, repair: BEHAVIOR, refusals: 1 });
  const budget = await runModelLoop(input({ provider: tapeBudget.provider, workOrder: { ...ORDER, budget: { ...ORDER.budget, maxCostUsd: 0.0000001 } } }));
  assert.ok(budget.refusals.some((r) => r.refusal.rule === MODEL_BUDGET_EXHAUSTED && r.refusal.path === 'budget.cost'), 'the cost ceiling refuses by name');
  assert.ok(!budget.log.includes('hours'), 'the refused session appended zero bytes');
  assert.equal(budget.artifact, null, 'nothing publishes');

  const never = await runModelLoop(input({ provider: countingProvider, workOrder: { ...ORDER, approvalBoundary: 'never' } }));
  assert.ok(never.refusals.some((r) => r.refusal.rule === MODEL_APPROVAL_NEVER), 'the never boundary refuses');
  assert.equal(never.log, '', 'zero bytes');

  const deadline = await runModelLoop(input({ provider: countingProvider, workOrder: { ...ORDER, deadlineOrWake: '1' } }));
  assert.ok(deadline.refusals.some((r) => r.refusal.rule === MODEL_DEADLINE_PASSED), 'the deadline refuses by name');
  assert.equal(deadline.log, '', 'zero bytes');

  const { budget: _omit, ...incomplete } = ORDER;
  const missing = await runModelLoop(input({ provider: countingProvider, workOrder: { ...incomplete, budget: undefined as unknown as WorkOrder['budget'] } }));
  assert.ok(missing.refusals.some((r) => r.refusal.rule === MODEL_WORK_ORDER_INCOMPLETE && r.refusal.path === 'workOrder.budget'), 'the missing field refuses by name');
  assert.equal(missing.log, '', 'zero bytes');

  assert.equal(calls, 0, 'no provider call happened in any of the gate-first scenarios');
});

test('model loop: a stage out of order refuses and stops the loop', async () => {
  await initWasm();
  const report = await runModelLoop(input({ provider: { propose: async () => JSON.stringify(DESIGN) } }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === MODEL_STAGE_ORDER), 'the mismatch refuses by name');
  assert.equal(report.log, '', 'zero bytes');
  assert.equal(report.artifact, null, 'no artifact');
});

test('model loop: a scope violation repairs like a grammar refusal', async () => {
  await initWasm();
  const tape = stagedProvider({ first: BEHAVIOR_SCOPE, repair: BEHAVIOR, refusals: 1 });
  const report = await runModelLoop(input({ provider: tape.provider }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === MODEL_SCOPE_REFUSAL && r.refusal.path === 'outside:thing'), 'the scope refusal names the path');
  assert.ok(statesEqual(report.state, QUALITY_DOCUMENT), 'the repaired packet lands the full document');
});

test('model loop: the store holds exactly the canonical log after the run', async () => {
  await initWasm();
  const store = memoryPersistIo();
  const report = await runModelLoop(input({ store }));
  assert.equal(await store.read(), report.log, 'the store holds the canonical log alone');
  assert.equal(foldEvents(report.log) !== null, true, 'the stored log folds');
  assert.equal(report.log.includes('golem'), true, 'the model journals as the golem writer');
});

test('model loop: a provider that rejects (network, 500) stops with provider_down, never an unhandled rejection', async () => {
  await initWasm();
  const down = { propose: async (): Promise<string> => { throw new Error('upstream 503'); } };
  const report = await runModelLoop(input({ provider: down }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === PROVIDER_DOWN && r.refusal.path === 'provider'), 'the provider failure refuses by name');
  assert.ok(report.refusals.some((r) => r.reason.includes('upstream 503')), 'the provider message is recorded in the reason, never as the rule');
  assert.equal(report.log, '', 'zero bytes journaled');
  assert.equal(report.artifact, null, 'nothing publishes');
  assert.ok(report.returnToReview.unresolved.some((l) => l.includes(PROVIDER_DOWN)), 'the failure is unresolved');
  assert.equal(
    report.returnToReview.nextAction,
    `stop: ${PROVIDER_DOWN} — the provider rejected the call; the document is untouched, retry the run when the provider is back`,
    'the next action stops the run, it does not spend the repair budget',
  );
});

test('model loop: a provider that throws a non-Error still refuses provider_down, never an uncaught throw', async () => {
  await initWasm();
  const down = { propose: async (): Promise<string> => { throw 'connection dropped'; } };
  const report = await runModelLoop(input({ provider: down }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === PROVIDER_DOWN && r.refusal.path === 'provider'), 'the non-Error throw refuses by name');
  assert.equal(report.log, '', 'zero bytes journaled');
});

test('model loop: a preflight provider rejection refuses provider_down with the accepted prefix intact', async () => {
  await initWasm();
  const byStage = { structure: STRUCTURE, content: CONTENT, design: DESIGN, behavior: BEHAVIOR };
  const preflightDown = {
    propose: async (request: { readonly stage: string }): Promise<string> => {
      if (request.stage === 'publish-preflight') throw new Error('gateway timeout');
      const packet = byStage[request.stage as keyof typeof byStage];
      if (packet === undefined) throw new Error(`unexpected stage ${request.stage}`);
      return JSON.stringify(packet);
    },
  };
  const report = await runModelLoop(input({ provider: preflightDown }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === PROVIDER_DOWN && r.refusal.path === 'provider'), 'the preflight failure refuses by name');
  assert.equal(report.artifact, null, 'nothing publishes');
  assert.ok(report.log.includes('hours'), 'the accepted prefix stays in the log');
});

test('model loop: a store that rejects the final write names persist_failed and the report returns with the log authoritative', async () => {
  await initWasm();
  let settled = '';
  const failingStore = {
    read: async () => settled,
    write: async (_contents: string): Promise<void> => {
      throw new Error('quota exceeded');
    },
  };
  const report = await runModelLoop(input({ store: failingStore }));
  assert.ok(report.refusals.some((r) => r.refusal.rule === 'persist_failed' && r.refusal.path === 'log'), 'the store rejection refuses by name');
  assert.ok(report.log.includes('golem'), 'the in-memory log stays authoritative in the report');
  assert.equal(await failingStore.read(), '', 'the store keeps its last settled snapshot');
  assert.equal(
    report.returnToReview.nextAction,
    'stop: persist_failed — the store rejected the write; the log is in this report, retry at the next settle point',
    'the next action names the retry at the next settle point',
  );
});

test('model loop: the pack seam maps through the shared rule helper and no fabricated rule name exists in the loop', () => {
  const src = readFileSync(new URL('./live-loop.ts', import.meta.url), 'utf8');
  assert.ok(src.includes('publishRefusalRule('), 'the loop maps the pack throw through the shared rule helper (FINDING-2 class)');
  assert.ok(!src.includes("'invalid_op'"), 'no fabricated refusal name exists in the loop (refusals.ts is the one source of truth)');
});
