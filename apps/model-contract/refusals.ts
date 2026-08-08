//! apps/model-contract/refusals.ts — the model-contract rule names, one source
//! of truth (openspec/changes/model-contract/spec.md). Every refusal the wedge
//! prints is one of these constants; a test pins each name so a drift is a
//! test failure, not a silent re-negotiation of the contract.

/** The boundary could not parse provider output into a typed proposal packet.
 * Raw output is never executed and never logged as document state. */
export const MODEL_UNTYPED_OUTPUT = 'model_untyped_output';

/** A work order is missing one of its required fields; the run is refused
 * before provider invocation. The refusal's path names the missing field. */
export const MODEL_WORK_ORDER_INCOMPLETE = 'model_work_order_incomplete';

/** A work-order field is present but invalid (a zero budget, an unknown
 * approval boundary). */
export const MODEL_WORK_ORDER_INVALID = 'model_work_order_invalid';

/** The work-order budget (tokens or cost) was exhausted mid-run. */
export const MODEL_BUDGET_EXHAUSTED = 'model_budget_exhausted';

/** The work-order deadlineOrWake passed before the run finished. */
export const MODEL_DEADLINE_PASSED = 'model_deadline_passed';

/** The approval boundary is `never`: no mutation may happen, refused before
 * any provider call. */
export const MODEL_APPROVAL_NEVER = 'model_approval_never';

/** The retry cap was reached: a refused proposal was repaired, bounded by
 * budget, and the wedge stopped with this name instead of guessing again. */
export const REPAIR_EXHAUSTED = 'repair_exhausted';

/** The provider repeated a byte-identical proposal packet after a refusal —
 * the repair loop must propose a different packet or stop. */
export const MODEL_REPEAT_PROPOSAL = 'model_repeat_proposal';

/** A session tried to run a stage out of the fixed order; later stages are
 * never silently executed. */
export const MODEL_STAGE_ORDER = 'model_stage_order';

/** A packet touches a path outside the work order's declared scope. */
export const MODEL_SCOPE_REFUSAL = 'model_scope_refusal';

/** The human refused a valid proposal at the acceptance boundary; the refusal
 * records the proposal id, paths, rule, and reason. */
export const HUMAN_REFUSED = 'human_refused';

/** A publish-preflight packet carried operations; the preflight proposes
 * nothing. */
export const MODEL_PREFLIGHT_OPS = 'model_preflight_ops';

/** The provider rejected the call (network outage, upstream 500) or threw a
 *  non-RefusalError. The run stops with the document untouched; the repair
 *  budget never spends on a provider failure (it is not a document failure),
 *  and the message is recorded in the reason, never as the rule. */
export const PROVIDER_DOWN = 'provider_down';

/** The structure stage produced no application plan, or a plan naming no
 *  region — the brief was planned, the plan is not. Nothing publishes. */
export const BRIEF_UNPLANNED = 'brief_unplanned';

/** A plan region has no document evidence: no node at its path or under its
 *  prefix, or only placeholder geometry ({tag, x, y, w, h} alone). */
export const ARTIFACT_REGION_MISSING = 'artifact_region_missing';

/** A required user-visible state is not reachable: the addressed field does
 *  not hold the plan's value in the fold. */
export const ARTIFACT_STATE_MISSING = 'artifact_state_missing';

/** A primary action has no reachable result: its live wire or an endpoint
 *  field is missing from the fold. */
export const ARTIFACT_ACTION_UNREACHABLE = 'artifact_action_unreachable';

/** The folded surface fails at runtime: an active wire does not resolve, the
 *  responsive layout refuses at a plan width, or a plan action does not fire. */
export const ARTIFACT_RUNTIME_FAILED = 'artifact_runtime_failed';

/** The refusals the model-contract wedge must be able to print, as data. */
export const MODEL_REFUSALS: readonly { readonly rule: string; readonly path: string }[] = [
  { rule: MODEL_UNTYPED_OUTPUT, path: '' },
  { rule: MODEL_WORK_ORDER_INCOMPLETE, path: 'workOrder.budget' },
  { rule: MODEL_WORK_ORDER_INVALID, path: 'workOrder.budget' },
  { rule: MODEL_BUDGET_EXHAUSTED, path: 'budget' },
  { rule: MODEL_DEADLINE_PASSED, path: 'workOrder.deadlineOrWake' },
  { rule: MODEL_APPROVAL_NEVER, path: 'workOrder.approvalBoundary' },
  { rule: REPAIR_EXHAUSTED, path: 'budget.retryCap' },
  { rule: MODEL_REPEAT_PROPOSAL, path: '' },
  { rule: MODEL_STAGE_ORDER, path: '' },
  { rule: MODEL_SCOPE_REFUSAL, path: '' },
  { rule: HUMAN_REFUSED, path: '' },
  { rule: MODEL_PREFLIGHT_OPS, path: 'packet.operations' },
  { rule: PROVIDER_DOWN, path: 'provider' },
  { rule: BRIEF_UNPLANNED, path: 'plan' },
  { rule: ARTIFACT_REGION_MISSING, path: 'plan.regions' },
  { rule: ARTIFACT_STATE_MISSING, path: 'plan.states' },
  { rule: ARTIFACT_ACTION_UNREACHABLE, path: 'plan.actions' },
  { rule: ARTIFACT_RUNTIME_FAILED, path: 'artifact' },
];
