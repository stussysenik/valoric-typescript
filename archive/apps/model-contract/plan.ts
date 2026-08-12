//! apps/model-contract/plan.ts — the typed application plan (openspec/changes/
//! generation-quality, tasks 1.2/1.3, spec §"staged generation consumes an
//! application plan" and §"runtime evidence is part of the quality packet").
//! The structure stage produces one plan naming the application regions, their
//! content responsibilities, the primary actions, the required user-visible
//! states as addressed document values, the responsive widths, and acceptance
//! evidence. Every later stage receives the same plan; publish refuses when the
//! folded document does not evidence it. Everything here is PURE — no serve,
//! no browser, no GUI; the visual verdict stays the user's (Face Law).
//!
//! The plan's evidence is mechanical: a region is evidenced by a document node
//! at its path (or under its prefix) carrying at least one non-geometry field —
//! a node that is ONLY {tag, x, y, w, h} is placeholder geometry (DESIGN.md).
//! An action is evidenced by its live wire and both endpoint fields. A state is
//! evidenced by its addressed value in the fold. Runtime evidence is the folded
//! surface evaluated through the real seams: every active wire resolves, the
//! responsive layout satisfies at every plan width, and every primary action
//! fires. Refusal names come from refusals.ts, the one source of truth.

import { validateOpAgainstState, type Refusal, type State } from '../../ts/canvas/binding.ts';
import { applyOpToState } from '../../ts/index.ts';
import { renderResponsiveScene } from '../../ts/layout/responsive.ts';
import { evaluateState } from '../../ts/canvas/render.ts';
import {
  ARTIFACT_ACTION_UNREACHABLE,
  ARTIFACT_REGION_MISSING,
  ARTIFACT_RUNTIME_FAILED,
  ARTIFACT_STATE_MISSING,
} from './refusals.ts';

/** One named region: its document address, its content responsibility, and the
 *  role the reader understands it to play. `path` may be a prefix (e.g. `dish`
 *  matches `dish/1`) when the region is a family of nodes. */
export interface RegionPlan {
  readonly name: string;
  readonly path: string;
  readonly responsibility: string;
}

/** One required user-visible state, addressed mechanically: the named field
 *  on the named document path must hold the value for the state to be
 *  reachable. `empty`/`loading`/`error`/`disabled` are names, not magic — the
 *  plan SHALL spell where the state lives. */
export interface StatePlan {
  readonly name: string;
  readonly path: string;
  readonly field: string;
  readonly value: number;
}

/** One primary action: a click on the button field propagates through the
 *  live wire to the target field. */
export interface ActionPlan {
  readonly name: string;
  readonly button: string;
  readonly sourceField: string;
  readonly target: string;
}

/** The typed application plan the structure stage produces and every later
 *  stage inherits. `responsive` names the widths the artifact must satisfy;
 *  `evidence` records the acceptance evidence in the human's own words. */
export interface AppPlan {
  readonly regions: readonly RegionPlan[];
  readonly actions: readonly ActionPlan[];
  readonly states: readonly StatePlan[];
  readonly responsive: readonly number[];
  readonly evidence: readonly string[];
}

/** The geometry-only fields: a node carrying ONLY these is placeholder
 *  geometry, not content (DESIGN.md composition law). */
const GEOMETRY_FIELDS = new Set(['tag', 'x', 'y', 'w', 'h']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

function isStrings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isNonEmptyString);
}

function isPositiveIntegers(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'number' && Number.isInteger(v) && v > 0);
}

/** The plan shape gate at the provider boundary: every field is spelled or
 *  the plan is not a plan. A shape violation is a boundary refusal
 *  (`model_untyped_output` at `plan`), never a silent default. */
export function isAppPlan(value: unknown): value is AppPlan {
  if (!isRecord(value)) return false;
  if (!Array.isArray(value.regions)) return false;
  if (!Array.isArray(value.actions)) return false;
  if (!Array.isArray(value.states)) return false;
  if (!Array.isArray(value.evidence)) return false;
  if (!isPositiveIntegers(value.responsive)) return false;
  if (!isStrings(value.evidence)) return false;
  for (const region of value.regions) {
    if (!isRecord(region) || !isNonEmptyString(region.name) || !isNonEmptyString(region.path) || !isNonEmptyString(region.responsibility)) return false;
  }
  for (const action of value.actions) {
    if (!isRecord(action) || !isNonEmptyString(action.name) || !isNonEmptyString(action.button) || !isNonEmptyString(action.sourceField) || !isNonEmptyString(action.target)) return false;
  }
  for (const state of value.states) {
    if (!isRecord(state) || !isNonEmptyString(state.name) || !isNonEmptyString(state.path) || !isNonEmptyString(state.field)) return false;
    if (typeof state.value !== 'number' || !Number.isInteger(state.value)) return false;
  }
  return true;
}

/** The document nodes a region addresses: its own path, or the family under
 *  its prefix. */
function regionNodes(state: State, path: string): readonly [string, Readonly<Record<string, number>>][] {
  return Object.entries(state).filter(([candidate]) => candidate === path || candidate.startsWith(`${path}/`));
}

/** Plan evidence, region by region: the fold must carry a node at the
 *  region's address with at least one non-geometry field — a geometry-only
 *  node is placeholder geometry (DESIGN.md), a missing node is a missing
 *  region. Refuses `artifact_region_missing` with the plan path. */
function regionEvidence(state: State, region: RegionPlan): Refusal | null {
  const nodes = regionNodes(state, region.path);
  if (nodes.length === 0) return { rule: ARTIFACT_REGION_MISSING, path: region.path };
  const hasContent = nodes.some(([, node]) => Object.keys(node).some((field) => !GEOMETRY_FIELDS.has(field)));
  return hasContent ? null : { rule: ARTIFACT_REGION_MISSING, path: region.path };
}

/** Plan evidence, action by action: the live wire must exist, and both the
 *  button node and the target field must be in the fold. Refuses
 *  `artifact_action_unreachable` with the missing path. */
function actionEvidence(state: State, action: ActionPlan): Refusal | null {
  const wirePath = `wire:${action.button}.${action.sourceField}->${action.target}`;
  const wire = state[wirePath];
  if (wire === undefined || wire['active'] !== 1) return { rule: ARTIFACT_ACTION_UNREACHABLE, path: wirePath };
  if (state[action.button] === undefined) return { rule: ARTIFACT_ACTION_UNREACHABLE, path: action.button };
  const [targetPath, targetField] = action.target.split('.') as [string, string];
  if (state[targetPath]?.[targetField] === undefined) return { rule: ARTIFACT_ACTION_UNREACHABLE, path: action.target };
  return null;
}

/** Plan evidence, state by state: the addressed document value must hold in
 *  the fold. Refuses `artifact_state_missing` naming the state. */
function stateEvidence(state: State, statePlan: StatePlan): Refusal | null {
  return state[statePlan.path]?.[statePlan.field] === statePlan.value
    ? null
    : { rule: ARTIFACT_STATE_MISSING, path: `plan.state ${statePlan.name} (${statePlan.path}.${statePlan.field}=${statePlan.value})` };
}

/** The plan evidence gate: every named region, action, and state of the plan
 *  against the folded document. One refusal per missing item, each naming its
 *  plan path. Pure. */
export function evaluatePlanEvidence(state: State, plan: AppPlan): readonly Refusal[] {
  const refusals: Refusal[] = [];
  for (const region of plan.regions) {
    const refusal = regionEvidence(state, region);
    if (refusal !== null) refusals.push(refusal);
  }
  for (const action of plan.actions) {
    const refusal = actionEvidence(state, action);
    if (refusal !== null) refusals.push(refusal);
  }
  for (const statePlan of plan.states) {
    const refusal = stateEvidence(state, statePlan);
    if (refusal !== null) refusals.push(refusal);
  }
  return refusals;
}

/** One click on the folded document: a human set on the button field, applied
 *  through the same op seam and evaluated through the same wire projection the
 *  surface paints. Pure — nothing persists, nothing serves. On failure the
 *  returned path is the visible path the refusal names. */
export function simulateAction(state: State, button: string, sourceField: string, target: string): { readonly ok: boolean; readonly path: string } {
  const wirePath = `wire:${button}.${sourceField}->${target}`;
  const wire = state[wirePath];
  if (wire === undefined || wire['active'] !== 1) return { ok: false, path: wirePath };
  const op = {
    name: 'click',
    fwd: { [button]: { [sourceField]: 1 } },
    inv: { [button]: { [sourceField]: 0 } },
    from: 0,
    to: 0,
  };
  const refusal = validateOpAgainstState(state, op);
  if (refusal !== null) return { ok: false, path: `${button}.${sourceField}` };
  const [targetPath, targetField] = target.split('.') as [string, string];
  const after = evaluateState(applyOpToState(state, op), 1)[targetPath]?.[targetField];
  if (after !== 1) return { ok: false, path: target };
  return { ok: true, path: target };
}

/** The runtime evidence gate: the folded surface evaluated through the real
 *  seams — every active wire resolves its endpoints, the responsive layout
 *  satisfies at every plan width, and every plan action fires. A failure is
 *  a visible runtime error: `artifact_runtime_failed` with the visible path.
 *  Grammar alone is NOT this gate — the fold is the artifact, and the layout
 *  solver and the wire projection are what the surface actually paints. */
export function evaluateRuntimeEvidence(state: State, plan: AppPlan): readonly Refusal[] {
  const refusals: Refusal[] = [];
  for (const [path, node] of Object.entries(state)) {
    if (!path.startsWith('wire:') || node['active'] !== 1) continue;
    const body = path.slice('wire:'.length);
    const arrow = body.indexOf('->');
    if (arrow === -1) {
      refusals.push({ rule: ARTIFACT_RUNTIME_FAILED, path });
      continue;
    }
    const source = body.slice(0, arrow);
    const target = body.slice(arrow + 2);
    const [sourcePath, sourceField] = source.split('.') as [string, string];
    const [targetPath, targetField] = target.split('.') as [string, string];
    if (state[sourcePath]?.[sourceField] === undefined || state[targetPath]?.[targetField] === undefined) {
      refusals.push({ rule: ARTIFACT_RUNTIME_FAILED, path });
    }
  }
  for (const width of plan.responsive) {
    const result = renderResponsiveScene(state, width);
    if (result.kind === 'refusal') {
      refusals.push({ rule: ARTIFACT_RUNTIME_FAILED, path: result.refusal.path });
    }
  }
  for (const action of plan.actions) {
    const click = simulateAction(state, action.button, action.sourceField, action.target);
    if (!click.ok) refusals.push({ rule: ARTIFACT_RUNTIME_FAILED, path: click.path });
  }
  return refusals;
}
