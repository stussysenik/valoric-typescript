//! apps/model-contract/test-work-order.ts — the work-order gate (model-contract
//! task 3.1). The falsifiable claim: an incomplete work order is refused before
//! any provider invocation, naming the missing field; a budget or boundary
//! violation refuses by name with zero bytes; the retry cap and deadline are
//! enforced; and the return-to-review packet gets exactly one recommended next
//! action. The refusal names come from refusals.ts, the one source of truth.

import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import {
  MODEL_APPROVAL_NEVER,
  MODEL_BUDGET_EXHAUSTED,
  MODEL_DEADLINE_PASSED,
  MODEL_WORK_ORDER_INCOMPLETE,
  MODEL_WORK_ORDER_INVALID,
  MODEL_REFUSALS,
} from './refusals.ts';
import {
  approvalRefusal,
  budgetExhausted,
  deadlinePassed,
  recommendNextAction,
  retryAllowed,
  validateWorkOrder,
  type WorkOrder,
} from './work-order.ts';

const ORDER: WorkOrder = {
  project: 'p1',
  sourceHead: null,
  userJob: 'a landing page with an order button',
  scope: ['shop', 'dish', 'btn', 'layout:', 'wire:btn/order'],
  acceptanceGate: 'the artifact renders at 320/768/1440 and the order button lights the count',
  budget: { maxTokens: 10_000, maxCostUsd: 0.5, maxRetries: 3 },
  deadlineOrWake: '600',
  approvalBoundary: 'manual',
  rollback: 'reopen the prior publish artifact',
  nextAction: 'structure',
};

test('work order: a complete order validates clean', () => {
  assert.equal(validateWorkOrder(ORDER), null, 'the complete order refuses nothing');
});

test('work order: a missing field refuses by name BEFORE any provider call', () => {
  const { budget: _omit, ...withoutBudget } = ORDER;
  const refusal = validateWorkOrder({ ...withoutBudget, budget: undefined as unknown as WorkOrder['budget'] });
  assert.equal(refusal?.rule, MODEL_WORK_ORDER_INCOMPLETE, 'the refusal names the rule');
  assert.equal(refusal?.path, 'workOrder.budget', 'the refusal names the missing field');
});

test('work order: an invalid budget or boundary refuses by name', () => {
  assert.deepEqual(validateWorkOrder({ ...ORDER, budget: { ...ORDER.budget, maxCostUsd: 0 } }), {
    rule: MODEL_WORK_ORDER_INVALID,
    path: 'workOrder.budget',
  });
  assert.deepEqual(
    validateWorkOrder({ ...ORDER, approvalBoundary: 'autonomous' as unknown as WorkOrder['approvalBoundary'] }),
    { rule: MODEL_WORK_ORDER_INVALID, path: 'workOrder.approvalBoundary' },
  );
});

test('work order: the budget gate caps tokens, cost, and retries by name', () => {
  assert.deepEqual(budgetExhausted(ORDER, { tokens: 10_001, costUsd: 0.01 }, 0), {
    rule: MODEL_BUDGET_EXHAUSTED,
    path: 'budget.tokens',
  });
  assert.deepEqual(budgetExhausted(ORDER, { tokens: 10, costUsd: 0.51 }, 0), {
    rule: MODEL_BUDGET_EXHAUSTED,
    path: 'budget.cost',
  });
  assert.deepEqual(budgetExhausted(ORDER, { tokens: 10, costUsd: 0.01 }, 3), {
    rule: MODEL_BUDGET_EXHAUSTED,
    path: 'budget.retries',
  });
  assert.equal(budgetExhausted(ORDER, { tokens: 10, costUsd: 0.01 }, 2), null, 'inside the cap, no refusal');
  assert.equal(retryAllowed(ORDER, 2), true, 'retries under the cap are allowed');
  assert.equal(retryAllowed(ORDER, 3), false, 'the cap is exclusive');
});

test('work order: the deadline and the never boundary refuse by name', () => {
  assert.deepEqual(deadlinePassed(ORDER, 601), { rule: MODEL_DEADLINE_PASSED, path: 'workOrder.deadlineOrWake' });
  assert.equal(deadlinePassed(ORDER, 599), null, 'inside the deadline, no refusal');
  assert.equal(deadlinePassed({ ...ORDER, deadlineOrWake: '0' }, 999), null, 'no deadline means no refusal');
  assert.deepEqual(approvalRefusal({ ...ORDER, approvalBoundary: 'never' }), {
    rule: MODEL_APPROVAL_NEVER,
    path: 'workOrder.approvalBoundary',
  });
  assert.equal(approvalRefusal(ORDER), null, 'a manual boundary refuses nothing');
});

test('work order: a non-numeric deadline refuses by name instead of silently never firing', () => {
  assert.deepEqual(validateWorkOrder({ ...ORDER, deadlineOrWake: '2026-08-11T09:00:00Z' }), {
    rule: MODEL_WORK_ORDER_INVALID,
    path: 'workOrder.deadlineOrWake',
  });
  assert.deepEqual(validateWorkOrder({ ...ORDER, deadlineOrWake: 'later' }), {
    rule: MODEL_WORK_ORDER_INVALID,
    path: 'workOrder.deadlineOrWake',
  });
  assert.deepEqual(validateWorkOrder({ ...ORDER, deadlineOrWake: '-5' }), {
    rule: MODEL_WORK_ORDER_INVALID,
    path: 'workOrder.deadlineOrWake',
  });
  assert.equal(validateWorkOrder({ ...ORDER, deadlineOrWake: '600' }), null, 'a numeric deadline validates');
  assert.equal(validateWorkOrder({ ...ORDER, deadlineOrWake: '0' }), null, 'no deadline stays legal');
  assert.equal(validateWorkOrder({ ...ORDER, deadlineOrWake: '' }), null, 'an empty deadline stays legal');
});

test('work order: exactly one recommended next action', () => {
  assert.equal(
    recommendNextAction(ORDER, { refused: [], accepted: [], endedBy: null }),
    'run the structure stage on genesis',
  );
  assert.equal(
    recommendNextAction(ORDER, { refused: ['orphan_wire'], accepted: ['structure'], endedBy: null }),
    'repair the refusal orphan_wire (bounded by budget.maxRetries), or refuse it explicitly',
  );
  assert.equal(
    recommendNextAction(ORDER, { refused: [], accepted: ['structure', 'content'], endedBy: MODEL_BUDGET_EXHAUSTED }),
    `stop and ${MODEL_BUDGET_EXHAUSTED} — the gate ends the run; fix the cause before the next run`,
  );
  assert.equal(
    recommendNextAction(ORDER, { refused: ['human_refused'], accepted: ['structure'], endedBy: 'human_refused' }),
    'resume from the named document head and run the next staged proposal',
  );
  assert.equal(
    recommendNextAction(ORDER, { refused: ['model_repeat_proposal'], accepted: [], endedBy: 'model_repeat_proposal' }),
    're-run repair with a different packet, bounded by budget.maxRetries',
  );
  for (const action of [recommendNextAction(ORDER, { refused: [], accepted: [], endedBy: null })]) {
    assert.equal(typeof action, 'string', 'the next action is one string');
    assert.ok(action.trim().length > 0, 'the next action is never empty');
  }
});

test('work order: every refusal the wedge prints is pinned in the shared table', () => {
  const rules = new Set(MODEL_REFUSALS.map((r) => r.rule));
  for (const rule of [
    'model_untyped_output',
    MODEL_WORK_ORDER_INCOMPLETE,
    MODEL_WORK_ORDER_INVALID,
    MODEL_BUDGET_EXHAUSTED,
    MODEL_DEADLINE_PASSED,
    MODEL_APPROVAL_NEVER,
    'repair_exhausted',
    'model_repeat_proposal',
    'model_stage_order',
    'model_scope_refusal',
    'human_refused',
    'model_preflight_ops',
    'provider_down',
  ]) {
    assert.ok(rules.has(rule), `${rule} is pinned`);
  }
});
