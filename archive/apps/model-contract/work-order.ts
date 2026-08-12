//! apps/model-contract/work-order.ts — bounded work orders (openspec/changes/
//! model-contract, task 3.1, spec §"work orders are bounded"). Every model run
//! receives one work order carrying project, sourceHead, userJob, scope,
//! acceptanceGate, budget, deadlineOrWake, approvalBoundary, rollback, and
//! nextAction. A work order missing a required field is refused BEFORE any
//! provider invocation — this module is pure, so the refusal is structural:
//! no document bytes, no billable call, no publish side effect can exist when
//! the order itself refuses. Refusal names come from refusals.ts, the one
//! source of truth.

import type { Refusal } from '../../ts/canvas/binding.ts';
import {
  HUMAN_REFUSED,
  MODEL_APPROVAL_NEVER,
  MODEL_BUDGET_EXHAUSTED,
  MODEL_DEADLINE_PASSED,
  MODEL_REPEAT_PROPOSAL,
  MODEL_UNTYPED_OUTPUT,
  MODEL_WORK_ORDER_INCOMPLETE,
  MODEL_WORK_ORDER_INVALID,
  PROVIDER_DOWN,
} from './refusals.ts';

/** The run budget: token and cost ceilings plus the retry cap. */
export interface WorkBudget {
  readonly maxTokens: number;
  readonly maxCostUsd: number;
  readonly maxRetries: number;
}

/** One bounded model run. `sourceHead` may be null at genesis — the field
 * must be PRESENT (spelled on the order), but null is a legal value. */
export interface WorkOrder {
  readonly project: string;
  readonly sourceHead: string | null;
  readonly userJob: string;
  /** Path prefixes the run may touch — anything else refuses by name. */
  readonly scope: readonly string[];
  readonly acceptanceGate: string;
  readonly budget: WorkBudget;
  readonly deadlineOrWake: string;
  /** The approval boundary: every mutating proposal needs an explicit human
   * acceptance (`manual`) or nothing may ever mutate (`never`). */
  readonly approvalBoundary: 'manual' | 'never';
  readonly rollback: string;
  readonly nextAction: string;
}

/** The fields a work order must spell. `sourceHead` is optional here because
 * genesis orders carry null on purpose. */
const REQUIRED_FIELDS = [
  'project',
  'userJob',
  'scope',
  'acceptanceGate',
  'budget',
  'deadlineOrWake',
  'approvalBoundary',
  'rollback',
  'nextAction',
] as const;

/** The measured spend of a run, fed to the budget gate. */
export interface RunSpend {
  readonly tokens: number;
  readonly costUsd: number;
}

/** Validate a work order before any provider call. Null is a valid order; a
 * missing field refuses by name, naming the field path on the order. */
export function validateWorkOrder(order: WorkOrder): Refusal | null {
  for (const field of REQUIRED_FIELDS) {
    if ((order as Record<string, unknown>)[field] === undefined) {
      return { rule: MODEL_WORK_ORDER_INCOMPLETE, path: `workOrder.${field}` };
    }
  }
  if (order.budget.maxTokens <= 0 || order.budget.maxCostUsd <= 0 || order.budget.maxRetries < 0) {
    return { rule: MODEL_WORK_ORDER_INVALID, path: 'workOrder.budget' };
  }
  if (!['manual', 'never'].includes(order.approvalBoundary)) {
    return { rule: MODEL_WORK_ORDER_INVALID, path: 'workOrder.approvalBoundary' };
  }
  // A deadline that cannot parse would silently never fire — a masked config
  // error. The empty string and '0' stay legal: no deadline means no refusal
  // (the gate's tested convention); anything else must be a finite
  // non-negative number.
  if (order.deadlineOrWake !== '' && !(Number.isFinite(Number(order.deadlineOrWake)) && Number(order.deadlineOrWake) >= 0)) {
    return { rule: MODEL_WORK_ORDER_INVALID, path: 'workOrder.deadlineOrWake' };
  }
  return null;
}

/** The retry cap: a retry is allowed only within the budget's bound. */
export function retryAllowed(order: WorkOrder, retriesUsed: number): boolean {
  return retriesUsed < order.budget.maxRetries;
}

/** The token and cost legs of the budget gate — the retry cap lives in the
 * repair loop, which must not be blocked from its FIRST call. */
export function budgetSpendExhausted(order: WorkOrder, spend: RunSpend): Refusal | null {
  if (spend.tokens > order.budget.maxTokens) return { rule: MODEL_BUDGET_EXHAUSTED, path: 'budget.tokens' };
  if (spend.costUsd > order.budget.maxCostUsd) return { rule: MODEL_BUDGET_EXHAUSTED, path: 'budget.cost' };
  return null;
}

/** The budget gate, checked before EVERY provider call: tokens, cost, and
 * retries are all capped. Refused by name, zero bytes, no call. */
export function budgetExhausted(order: WorkOrder, spend: RunSpend, retriesUsed: number): Refusal | null {
  return budgetSpendExhausted(order, spend) ?? (!retryAllowed(order, retriesUsed) ? { rule: MODEL_BUDGET_EXHAUSTED, path: 'budget.retries' } : null);
}

/** The deadline gate: a run past its deadlineOrWake refuses by name before
 * any provider call — the fixture clock is a number, so the gate is
 * deterministic. */
export function deadlinePassed(order: WorkOrder, now: number): Refusal | null {
  const deadline = Number(order.deadlineOrWake);
  if (Number.isFinite(deadline) && deadline > 0 && now > deadline) {
    return { rule: MODEL_DEADLINE_PASSED, path: 'workOrder.deadlineOrWake' };
  }
  return null;
}

/** The approval boundary gate: `never` means no mutation may ever append. */
export function approvalRefusal(order: WorkOrder): Refusal | null {
  return order.approvalBoundary === 'never' ? { rule: MODEL_APPROVAL_NEVER, path: 'workOrder.approvalBoundary' } : null;
}

/** Exactly one recommended next action for the return-to-review packet: a
 * terminal gate ends the run (nothing to repair); a human refusal resumes the
 * loop; a duplicate retry repairs with a different packet; otherwise the
 * first open refusal is the repair target. */
export function recommendNextAction(
  order: WorkOrder,
  state: { readonly refused: readonly string[]; readonly accepted: readonly string[]; readonly endedBy: string | null },
): string {
  if (
    state.endedBy === MODEL_BUDGET_EXHAUSTED ||
    state.endedBy === MODEL_DEADLINE_PASSED ||
    state.endedBy === MODEL_APPROVAL_NEVER ||
    state.endedBy === MODEL_WORK_ORDER_INCOMPLETE ||
    state.endedBy === MODEL_WORK_ORDER_INVALID ||
    state.endedBy === MODEL_UNTYPED_OUTPUT
  ) {
    return `stop and ${state.endedBy} — the gate ends the run; fix the cause before the next run`;
  }
  if (state.endedBy === HUMAN_REFUSED) {
    return 'resume from the named document head and run the next staged proposal';
  }
  if (state.endedBy === PROVIDER_DOWN) {
    return `stop: ${PROVIDER_DOWN} — the provider rejected the call; the document is untouched, retry the run when the provider is back`;
  }
  if (state.endedBy === MODEL_REPEAT_PROPOSAL) {
    return 're-run repair with a different packet, bounded by budget.maxRetries';
  }
  if (state.endedBy !== null) {
    return `stop: ${state.endedBy} — review the return packet, then resume from the named document head`;
  }
  // A failed persist is not a document failure: the log is in the report and
  // the retry belongs to the next settle point, never to the model.
  if (state.refused.includes('persist_failed')) {
    return 'stop: persist_failed — the store rejected the write; the log is in this report, retry at the next settle point';
  }
  for (const rule of state.refused) {
    return `repair the refusal ${rule} (bounded by budget.maxRetries), or refuse it explicitly`;
  }
  if (state.accepted.length === 0) return `run the structure stage on ${order.sourceHead ?? 'genesis'}`;
  return 'resume from the named document head and run the next staged proposal';
}
