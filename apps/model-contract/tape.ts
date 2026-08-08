//! apps/model-contract/tape.ts — the offline staged-loop fixture (model-contract
//! task 5.1). The typed packets the fixture brief walks: structure -> content
//! -> design -> behavior, with the adversarial behavior packets the repair
//! loop consumes. The tape is the OFFLINE fixture — it is not evidence that a
//! live provider works; every gate prints that limit, it never pretends a
//! model ran. The tape implements the same `Provider` seam a live provider
//! implements (provider.ts), so tape and live evidence share one boundary and
//! are never confused.

import { hashOp, initWasm, type Op } from '../../ts/canvas/binding.ts';
import { RefusalError } from '../../ts/canvas/binding.ts';
import type { ProposalPacket, ProposalStage } from './packet.ts';
import type { Provider } from './provider.ts';
import { MODEL_STAGE_ORDER } from './refusals.ts';


// The packets hash their ops through the core, so the wasm leg must be live
// before the tape builds — one await at module scope, idempotent.
await initWasm();

/** The fixture brief — corpus id landing-06. */
export const BRIEF = 'an order landing for a ramen shop: name, hours, three dishes with prices, and an order button that lights an order count';

/** The typed application plan the fixture's structure stage produces: three
 *  regions (hero, menu, action), one primary action, the empty/open states
 *  the document must express, the three falsifier widths, and the acceptance
 *  evidence in the brief's own words. */
export const LANDING_PLAN = {
  regions: [
    { name: 'hero', path: 'shop', responsibility: 'the shop, its hours, and the order count' },
    { name: 'menu', path: 'dish', responsibility: 'the three dishes and their prices' },
    { name: 'action', path: 'btn/order', responsibility: 'the order button and its pressed state' },
  ],
  actions: [{ name: 'place-order', button: 'btn/order', sourceField: 'pressed', target: 'shop.ordered' }],
  states: [
    { name: 'empty', path: 'shop', field: 'ordered', value: 0 },
    { name: 'open', path: 'shop', field: 'hours', value: 9 },
  ],
  responsive: [320, 768, 1440],
  evidence: [
    'the hero names the shop and its hours',
    'the menu lists three dishes with prices',
    'a click on the order button lights the order count',
  ],
};

function op(name: string, fwd: Record<string, Record<string, number | null>>): Op {
  const inv: Record<string, Record<string, number | null>> = {};
  for (const [path, values] of Object.entries(fwd)) {
    inv[path] = Object.fromEntries(Object.entries(values).map(([field]) => [field, null]));
  }
  return hashOp({ name, fwd, inv, from: 0, to: 0 });
}

export function packet(id: string, stage: ProposalStage, operations: readonly Op[], summary: string, costUsd = 0.0004, plan: AppPlan | null = null): ProposalPacket {
  return {
    id,
    stage,
    sourceHead: 'genesis',
    operations,
    touchedPaths: operations.flatMap((o) => Object.keys(o.fwd)),
    assumptions: ['offline tape fixture'],
    validation: { valid: true, refusals: [] },
    estimatedCost: { inputTokens: 100, outputTokens: 30, costUsd },
    summary,
    plan,
  };
}

export const STRUCTURE = packet('tape:structure', 'structure', [op('structure', { shop: { tag: 0 }, 'dish/1': { tag: 1 }, 'dish/2': { tag: 1 }, 'dish/3': { tag: 1 }, 'btn/order': { tag: 2 } })], 'creates the shop, three dishes, and the order button', 0.0004, LANDING_PLAN);
export const CONTENT = packet('tape:content', 'content', [op('content', { shop: { hours: 9 }, 'dish/1': { price: 12 }, 'dish/2': { price: 14 }, 'dish/3': { price: 15 } })], 'fills the hours and the three dish prices');
export const DESIGN = packet('tape:design', 'design', [op('design', { shop: { x: 40, y: 40, w: 280, h: 120 }, 'layout:shop': { min_w: 280, max_w: 1200, inset_l: 20, inset_r: 20 }, 'btn/order': { x: 40, y: 180, w: 200, h: 40, pressed: 0 }, 'layout:btn/order': { min_w: 200, max_w: 600, inset_l: 20, inset_r: 20 } })], 'places the hero and button with responsive constraints');
export const BEHAVIOR = packet('tape:behavior', 'behavior', [op('behavior', { shop: { ordered: 0 }, 'meta/version': { major: 0, minor: 1, patch: 0 }, 'wire:btn/order.pressed->shop.ordered': { active: 1 } })], 'wires the order button to the order count and stamps the document version');
export const BEHAVIOR_BAD = packet('tape:behavior-bad', 'behavior', [op('behavior', { 'wire:btn/order.pressed->missing.x': { active: 1 } })], 'wires the button to a field that does not exist');
export const BEHAVIOR_SCOPE = packet('tape:behavior-scope', 'behavior', [op('behavior', { 'outside:thing': { tag: 0 } })], 'touches a path outside the work-order scope');
export const PREFLIGHT = packet('tape:preflight', 'publish-preflight', [], 'declares the artifact publishable', 0);

export interface WorkOrderShape {
  readonly project: string;
  readonly sourceHead: string | null;
  readonly userJob: string;
  readonly scope: readonly string[];
  readonly acceptanceGate: string;
  readonly budget: { readonly maxTokens: number; readonly maxCostUsd: number; readonly maxRetries: number };
  readonly deadlineOrWake: string;
  readonly approvalBoundary: 'manual' | 'never';
  readonly rollback: string;
  readonly nextAction: string;
}

export const ORDER: WorkOrderShape = {
  project: 'landing-06',
  sourceHead: null,
  userJob: BRIEF,
  scope: ['shop', 'dish', 'btn', 'meta', 'layout:', 'wire:btn/order'],
  acceptanceGate: 'renders at 320/768/1440 and the order button lights the count',
  budget: { maxTokens: 10_000, maxCostUsd: 1.0, maxRetries: 3 },
  deadlineOrWake: '600',
  approvalBoundary: 'manual',
  rollback: 'reopen the prior publish artifact',
  nextAction: 'structure',
};

/** Re-stage a packet as the repair session it is: the same operations under
 *  the `repair` stage, so the stage-order gate sees a repair, never a
 *  silently-repeated session. The threaded plan echoes through. */
function asRepair(pkt: ProposalPacket, plan: AppPlan | null): string {
  return JSON.stringify({ ...pkt, id: `tape:repair:${pkt.id}`, stage: 'repair' as const, plan });
}

/** The offline tape as a `Provider`: the behavior stage returns `first` for
 *  its first `refusals` attempts and `repair` afterwards; every other stage
 *  returns its frozen packet. The plan the loop threaded in `request.plan`
 *  echoes into every packet — the structure packet produces it, later stages
 *  prove they received the same plan. A request for a stage with no tape
 *  entry refuses `model_stage_order` by name. */
export function stagedProvider(behavior: { readonly first: ProposalPacket; readonly repair: ProposalPacket; readonly refusals: number }): { readonly provider: Provider; readonly callCount: () => number } {
  let calls = 0;
  let behaviorAttempts = 0;
  const provider: Provider = {
    propose: (request) => {
      calls += 1;
      if (request.stage === 'structure') return JSON.stringify({ ...STRUCTURE, plan: request.plan ?? LANDING_PLAN });
      if (request.stage === 'content') return JSON.stringify({ ...CONTENT, plan: request.plan });
      if (request.stage === 'design') return JSON.stringify({ ...DESIGN, plan: request.plan });
      if (request.stage === 'behavior') {
        behaviorAttempts += 1;
        return behaviorAttempts <= behavior.refusals ? JSON.stringify({ ...behavior.first, plan: request.plan }) : asRepair(behavior.repair, request.plan);
      }
      if (request.stage === 'repair') return asRepair(behavior.repair, request.plan);
      if (request.stage === 'publish-preflight') return JSON.stringify({ ...PREFLIGHT, plan: request.plan });
      throw new RefusalError({ rule: MODEL_STAGE_ORDER, path: `tape:${request.stage}` });
    },
  };
  return { provider, callCount: () => calls };
}
