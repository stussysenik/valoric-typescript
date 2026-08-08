//! apps/model-contract/quality.ts — the user-boundary quality gate
//! (openspec/changes/model-contract, task 6.1, spec §"artifact quality is
//! evaluated at the user boundary"). An artifact is evaluated for structure,
//! responsive behavior at 320/768/1440, its primary interaction, deterministic
//! publish, and reopen — all through PURE seams (the layout solver, the
//! canvas evaluation, the publish packet), never by serving the surface or
//! invoking browser tooling. A green core gate alone does NOT mark the
//! artifact useful; the visual verdict stays the user's (Face Law), printed
//! `NOT PROVEN` here.
//!
//! The quality fixture is the landing-06 order landing: the offline document
//! the staged loop builds and the quality gate evaluates.

import { foldEvents, type Refusal, type State } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { renderResponsiveScene } from '../../ts/layout/responsive.ts';
import { getAnimTracks } from '../../ts/canvas/render.ts';
import { createPublishArtifact, unpackPublishArtifact } from '../../ts/publish.ts';
import type { InteractionDescriptor } from './corpus.ts';
import { evaluatePlanEvidence, evaluateRuntimeEvidence, simulateAction, type AppPlan } from './plan.ts';

/** The publish seam's stable names — the only messages allowed to become a
 *  refusal rule. Anything else (an internal error, a non-Error throw) maps
 *  to the honest fallback; a raw message never poses as a named rule
 *  (the FINDING-2 class, closed in rung-05/adopt/launch). */
const PUBLISH_RULES = new Set([
  'publish_version_not_document_data',
  'publish_preview_drift',
  'publish_invalid_header',
  'publish_invalid_manifest',
  'publish_truncated',
  'publish_unexpected_bytes',
  'publish_fingerprint_mismatch',
]);

/** The publish refusal rule for one throw: a seam name, or the stable
 *  `publish_refused` fallback — never the raw error message. */
export function publishRefusalRule(err: unknown): string {
  return err instanceof Error && PUBLISH_RULES.has(err.message) ? err.message : 'publish_refused';
}

/** The frozen quality fixture: the landing-06 order landing — a hero and an
 * order button under responsive constraints, a live wire lighting the order
 * count, and the document version the pack reads (rung-10: version is
 * document data). This is the exact fold the staged loop lands on. */
export const QUALITY_DOCUMENT: State = {
  shop: { tag: 0, hours: 9, x: 40, y: 40, w: 280, h: 120, ordered: 0 },
  'dish/1': { tag: 1, price: 12 },
  'dish/2': { tag: 1, price: 14 },
  'dish/3': { tag: 1, price: 15 },
  'btn/order': { tag: 2, x: 40, y: 180, w: 200, h: 40, pressed: 0 },
  'layout:shop': { min_w: 280, max_w: 1200, inset_l: 20, inset_r: 20 },
  'layout:btn/order': { min_w: 200, max_w: 600, inset_l: 20, inset_r: 20 },
  'wire:btn/order.pressed->shop.ordered': { active: 1 },
  'meta/version': { major: 0, minor: 1, patch: 0 },
};

/** The widths the quality contract renders at. */
export const QUALITY_WIDTHS = [320, 768, 1440] as const;

export interface QualityVerdict {
  readonly structure: boolean;
  readonly widths: Readonly<Record<number, boolean>>;
  readonly widthRefusals: readonly Refusal[];
  readonly interaction: boolean;
  readonly interactionDetail: string;
  readonly publishDeterministic: boolean;
  readonly reopenFolds: boolean;
  /** A named refusal from the pack seam (version-as-data, preview drift,
   *  fingerprint) — the gate refuses by name, never an uncaught throw. */
  readonly publishRefusal: Refusal | null;
  /** Whether the application plan was supplied and evaluated. */
  readonly planPresent: boolean;
  /** The plan evidence refusals — a region with no document evidence
   *  (`artifact_region_missing`), an action whose wire or endpoint is absent
   *  (`artifact_action_unreachable`), a state whose addressed value is not in
   *  the fold (`artifact_state_missing`). */
  readonly planEvidence: readonly Refusal[];
  /** The runtime evidence refusals — an active wire that does not resolve,
   *  an unsatisfiable layout at a plan width, an action that does not fire
   *  (`artifact_runtime_failed`, each with the visible path). */
  readonly runtimeRefusals: readonly Refusal[];
  readonly verdict: 'PASS' | 'FAIL';
  /** What the gate does NOT claim: the visual verdict is the user's. */
  readonly notProven: readonly string[];
}

/** Simulate one click on the folded document: a human set on the button
 *  field, applied through the same op seam and evaluated through the same wire
 *  projection the surface paints. Pure — nothing persists, nothing serves.
 *  The mechanics live in plan.ts's `simulateAction` (the runtime evidence
 *  gate shares them); this wrapper renders the human-readable detail. */
function simulateClick(state: State, button: string, sourceField: string, target: string): { readonly ok: boolean; readonly detail: string } {
  const result = simulateAction(state, button, sourceField, target);
  return result.ok
    ? { ok: true, detail: `a click on ${button} lights ${target} through wire:${button}.${sourceField}->${target}` }
    : { ok: false, detail: `the click failed at ${result.path}` };
}

/** The primary interaction, machine-checked against a folded document: for a
 * `switch`, a click on the button propagates through the live wire to the
 * target; for `increment`, the expression tree is present and the field
 * evaluates; for `motion`, a typed motion track is live on load; `static` is
 * an honest no-interaction artifact. Pure reads plus one scratch click. */
export function evaluateInteraction(state: State, descriptor: InteractionDescriptor): { readonly works: boolean; readonly detail: string } {
  if (descriptor.kind === 'static') {
    const activeWires = Object.keys(state).filter((p) => p.startsWith('wire:') && state[p]?.['active'] === 1);
    return activeWires.length === 0
      ? { works: true, detail: 'honestly static: no active wire' }
      : { works: false, detail: `declared static but ${activeWires.length} active wire(s)` };
  }
  if (descriptor.kind === 'motion') {
    const tracks = getAnimTracks(state);
    return tracks.length >= 1 ? { works: true, detail: `${tracks.length} motion track(s) live on load` } : { works: false, detail: 'no motion track' };
  }
  if (descriptor.kind === 'increment') {
    const lastDot = descriptor.field.lastIndexOf('.');
    const nodePath = lastDot === -1 ? descriptor.field : descriptor.field.slice(0, lastDot);
    const field = lastDot === -1 ? 'value' : descriptor.field.slice(lastDot + 1);
    const hasExprTree = Object.keys(state).some((p) => p.startsWith('expr/call/') && state[p]?.['kind'] === 2);
    const value = state[nodePath]?.[field];
    return typeof value === 'number' && hasExprTree
      ? { works: true, detail: `${descriptor.field} evaluates from the expression tree` }
      : { works: false, detail: `${descriptor.field} does not evaluate (expr tree ${hasExprTree ? 'present' : 'absent'})` };
  }
  const click = simulateClick(state, descriptor.button, descriptor.sourceField, descriptor.target);
  return { works: click.ok, detail: click.detail };
}

/** The quality verdict: structure, responsive widths, interaction, plan and
 *  runtime evidence, and deterministic publish + reopen. Pure — no serve, no
 *  browser, no GUI. The plan (when supplied) names the regions, actions, and
 *  states the artifact must evidence — the widths tested are the plan's own
 *  responsive list, and a plan item without evidence refuses the verdict. */
export function evaluateArtifact(
  state: State,
  descriptor: InteractionDescriptor,
  opts: { readonly log: string; readonly artifact: Uint8Array },
  plan: AppPlan | null = null,
): QualityVerdict {
  const structure = validateState(state) === null;

  const planEvidence = plan === null ? [] : evaluatePlanEvidence(state, plan);
  const runtimeRefusals = plan === null ? [] : evaluateRuntimeEvidence(state, plan);

  const widthsToTest = plan !== null && plan.responsive.length > 0 ? plan.responsive : QUALITY_WIDTHS;
  const widths: Record<number, boolean> = {};
  const widthRefusals: Refusal[] = [];
  for (const width of widthsToTest) {
    const result = renderResponsiveScene(state, width);
    if (result.kind === 'ok') {
      widths[width] = true;
    } else {
      widths[width] = false;
      widthRefusals.push(result.refusal);
    }
  }

  const interaction = evaluateInteraction(state, descriptor);

  const packet = {
    projectId: 'landing-06',
    target: 'react',
    log: opts.log,
    assets: {},
    preview: state,
  };
  let publishDeterministic = false;
  let reopenFolds = false;
  let publishRefusal: Refusal | null = null;
  try {
    const first = createPublishArtifact(packet);
    const second = createPublishArtifact(packet);
    publishDeterministic = first.every((byte, index) => byte === second[index]);
    const unpacked = unpackPublishArtifact(opts.artifact);
    reopenFolds = JSON.stringify(foldEvents(unpacked.log)) === JSON.stringify(state);
  } catch (err) {
    publishRefusal = { rule: publishRefusalRule(err), path: 'artifact' };
  }

  const pass =
    structure &&
    Object.values(widths).every((ok) => ok) &&
    interaction.works &&
    planEvidence.length === 0 &&
    runtimeRefusals.length === 0 &&
    publishDeterministic &&
    reopenFolds &&
    publishRefusal === null;

  return {
    structure,
    widths,
    widthRefusals,
    interaction: interaction.works,
    interactionDetail: interaction.detail,
    publishDeterministic,
    reopenFolds,
    publishRefusal,
    planPresent: plan !== null,
    planEvidence,
    runtimeRefusals,
    verdict: pass ? 'PASS' : 'FAIL',
    notProven: ['visual verdict at 320/768/1440 is the user\'s (Face Law)'],
  };
}
