//! apps/model-contract/live-loop.ts — the staged model loop (openspec/changes/
//! model-contract, task 5.1, spec §"sessions are staged proposals", §"human
//! approval is explicit", §"repair is cheaper than manual editing", and
//! §"return-to-review"). One brief walks structure -> content -> design ->
//! behavior -> review -> publish -> reopen. A session performs ONE stage only;
//! every packet crosses the boundary parser and is validated whole against the
//! current head before any byte appends, and every mutating boundary needs an
//! explicit human acceptance. A refused packet starts the bounded repair loop
//! (budget and retry capped, never an identical packet), and the run ends with
//! one return-to-review packet and exactly one recommended next action.
//!
//! The tape is NOT here: the loop consumes the `Provider` seam (provider.ts),
//! so the offline gates feed it fixtures and a user-requested live run can
//! feed it a real provider behind the same boundary. Nothing in this module
//! calls a network provider, opens a GUI, or requires credentials.

import { HistoryEngine, LogEngine, RefusalError, canonicalizeLog, foldEvents, type Op, type Refusal, type State } from '../../ts/canvas/binding.ts';
import { createPublishArtifact, unpackPublishArtifact } from '../../ts/publish.ts';
import type { PersistIo } from '../../ts/persist.ts';
import { proposeStaged, type Provider } from './provider.ts';
import type { ProposalPacket, ProposalStage } from './packet.ts';
import { publishRefusalRule } from './quality.ts';
import {
  HUMAN_REFUSED,
  MODEL_PREFLIGHT_OPS,
  MODEL_REPEAT_PROPOSAL,
  MODEL_SCOPE_REFUSAL,
  MODEL_STAGE_ORDER,
  MODEL_UNTYPED_OUTPUT,
  PROVIDER_DOWN,
  REPAIR_EXHAUSTED,
  BRIEF_UNPLANNED,
} from './refusals.ts';
import { approvalRefusal, budgetSpendExhausted, deadlinePassed, recommendNextAction, validateWorkOrder, type WorkOrder } from './work-order.ts';
import { planBrief, type BriefPlan } from './brief.ts';
import { evaluatePlanEvidence, evaluateRuntimeEvidence, type AppPlan } from './plan.ts';

/** The fixed manual baseline the repair gate compares against: a human fixes a
 * refused proposal in four minutes or the repair claim is not proven. */
export const MANUAL_REPAIR_BASELINE_MS = 240_000;

/** One clock unit in milliseconds — the supplied clock is dimensionless, so
 * the repair-time measurement states its unit. */
export const CLOCK_UNIT_MS = 1_000;

export interface LoopInput {
  readonly workOrder: WorkOrder;
  readonly brief: string;
  readonly target: string;
  readonly store: PersistIo;
  readonly clock: () => number;
  /** The human at every mutating boundary. The loop journals a packet only
   * when this returns accepted: true. */
  readonly humanAccept: (stage: ProposalStage, packet: ProposalPacket, head: string | null) => { readonly accepted: boolean; readonly reason?: string };
  /** The provider seam — the offline fixture or a live provider. */
  readonly provider: Provider;
}

export interface LoopStageResult {
  readonly stage: ProposalStage;
  readonly packetId: string | null;
  readonly accepted: boolean;
  readonly refusal: Refusal | null;
  readonly headBefore: string | null;
  readonly headAfter: string | null;
}

export interface RecordedRefusal {
  readonly packetId: string | null;
  readonly refusal: Refusal;
  readonly reason: string;
}

export interface LoopCost {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costUsd: number;
}

export interface ReturnToReview {
  readonly beforeHead: string | null;
  readonly afterHead: string | null;
  readonly proposals: readonly { readonly stage: ProposalStage; readonly packetId: string; readonly accepted: boolean; readonly refusal: Refusal | null }[];
  readonly evidence: readonly string[];
  readonly cost: LoopCost;
  readonly unresolved: readonly string[];
  readonly nextAction: string;
}

export interface LoopReport {
  readonly stages: readonly LoopStageResult[];
  readonly log: string;
  readonly state: State | null;
  readonly artifact: Uint8Array | null;
  readonly publishDeterministic: boolean;
  readonly reopenFolds: boolean;
  readonly refusals: readonly RecordedRefusal[];
  readonly cost: LoopCost;
  readonly returnToReview: ReturnToReview;
  /** The measured refusal-to-accepted-repair time, in the clock's units. */
  readonly repairTicks: number | null;
  readonly repairIsCheaperThanManual: boolean;
  /** The typed application plan threaded through every staged request — the
   *  structure packet produced it, the fold was checked against it before
   *  publish. Null when no structure plan was ever produced. */
  readonly plan: AppPlan | null;
}

/** Journal one typed packet through the same gesture seam the rest of the
 * surface uses: mark-open, per-path sets and removes, mark-close. The writer
 * is `golem` — a model proposal journals as what it is. */
function journalGesture(engine: LogEngine, t: number, op: Op): void {
  engine.append(t, 'golem', 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    if (Object.keys(sets).length > 0) engine.append(t, 'golem', 'set', path, sets);
    if (Object.keys(removes).length > 0) engine.append(t, 'golem', 'remove', path, removes);
  }
  engine.append(t, 'golem', 'mark_close', 'doc', {});
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function statesEqual(a: State, b: State): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** The scope gate: every path a packet touches must sit inside the work
 * order's declared prefixes — a packet proposing outside its scope refuses by
 * name with the offending path. A prefix ending in `:` (e.g. `layout:`) is a
 * namespace prefix and matches any path under it. */
function scopeRefusal(order: WorkOrder, packet: ProposalPacket): Refusal | null {
  for (const op of packet.operations) {
    for (const path of Object.keys(op.fwd)) {
      const inside = order.scope.some(
        (prefix) => path === prefix || path.startsWith(`${prefix}.`) || path.startsWith(`${prefix}/`) || (prefix.endsWith(':') && path.startsWith(prefix)),
      );
      if (!inside) return { rule: MODEL_SCOPE_REFUSAL, path };
    }
  }
  return null;
}

function headOf(hist: HistoryEngine): string | null {
  const branch = hist.branch();
  return branch.length === 0 ? null : (branch[branch.length - 1]![0] as string);
}

/** One session iteration: the provider seam, the boundary, the scope and
 *  grammar gates, and the bounded repair loop. Returns the typed outcome;
 *  every refusal is recorded here, once. `plan` is the plan the structure
 *  session produced (null until then) — every request carries the SAME plan,
 *  threaded, never re-derived; `planRequired` gates the structure session:
 *  a packet that produces no plan, or a plan naming no region, refuses
 *  `brief_unplanned` and repairs like any gate refusal. */
async function runSession(
  input: LoopInput,
  state: State,
  stage: ProposalStage,
  cost: LoopCost,
  refusals: RecordedRefusal[],
  unresolved: string[],
  tick: () => number,
  sourceHead: string | null,
  plan: AppPlan | null,
  planRequired: boolean,
  repairStart: { readonly value: () => number | null; readonly set: (t: number) => void },
): Promise<{ readonly accepted: boolean; readonly packet: ProposalPacket | null; readonly refusal: Refusal | null; readonly endedBy: string | null }> {
  let attempt = 0;
  let lastOperations: string | null = null;
  let lastRefusal: Refusal | null = null;
  while (true) {
    const gate = deadlinePassed(input.workOrder, tick()) ?? budgetSpendExhausted(input.workOrder, cost) ?? (attempt === 0 ? approvalRefusal(input.workOrder) : null);
    if (gate !== null) {
      refusals.push({ packetId: null, refusal: gate, reason: 'the gate stops the run before the provider call' });
      unresolved.push(`${stage}: ${gate.rule} at ${gate.path}`);
      return { accepted: false, packet: null, refusal: null, endedBy: gate.rule };
    }

    let packet: ProposalPacket;
    try {
      const briefPlan = planBrief(input.brief);
      if (!('text' in briefPlan)) {
        throw new RefusalError(briefPlan);
      }
      // Sequential by contract: the next packet depends on the refusal of the previous one.
      // eslint-disable-next-line no-await-in-loop
      packet = await proposeStaged(
        { brief: input.brief, briefPlan: briefPlan as BriefPlan, plan, stage: attempt === 0 ? stage : 'repair', sourceHead: sourceHead ?? 'genesis', sourceState: state },
        input.provider,
      );
    } catch (err) {
      if (err instanceof RefusalError) {
        refusals.push({ packetId: null, refusal: err.refusal, reason: 'the provider output is not the required packet' });
        unresolved.push(`${stage}: ${err.refusal.rule} at ${err.refusal.path}`);
        return { accepted: false, packet: null, refusal: null, endedBy: err.refusal.rule };
      }
      // A provider that rejects (network outage, upstream 500) or throws a
      // non-RefusalError stops the run by name; the repair budget never
      // spends on a provider failure (it is not a document failure), and
      // the message is recorded in the reason, never as the rule.
      const refusal: Refusal = { rule: PROVIDER_DOWN, path: 'provider' };
      refusals.push({ packetId: null, refusal, reason: `the provider rejected the call: ${err instanceof Error ? err.message : typeof err}` });
      unresolved.push(`${stage}: ${PROVIDER_DOWN} at provider`);
      return { accepted: false, packet: null, refusal: null, endedBy: PROVIDER_DOWN };
    }
    cost.inputTokens += packet.estimatedCost.inputTokens;
    cost.outputTokens += packet.estimatedCost.outputTokens;
    cost.costUsd += packet.estimatedCost.costUsd;

    if (packet.stage !== (attempt === 0 ? stage : 'repair')) {
      const refusal: Refusal = { rule: MODEL_STAGE_ORDER, path: `packet.stage (${packet.stage})` };
      refusals.push({ packetId: packet.id, refusal, reason: 'a session performs one stage only' });
      unresolved.push(`${stage}: ${refusal.rule} at ${refusal.path}`);
      return { accepted: false, packet, refusal, endedBy: MODEL_STAGE_ORDER };
    }
    const scope = scopeRefusal(input.workOrder, packet);
    const planRefusal: Refusal | null =
      planRequired && (packet.plan === null || packet.plan.regions.length === 0) ? { rule: BRIEF_UNPLANNED, path: 'plan' } : null;
    const validation = packet.validation;
    // valid=false implies a non-empty refusals list by construction
    // (validateOperations pushes every refusal at the boundary); the
    // fallback names the shape violation with a registered rule, never a
    // fabricated name.
    const gateRefusal = scope ?? planRefusal ?? (validation.valid ? null : validation.refusals[0] ?? { rule: MODEL_UNTYPED_OUTPUT, path: packet.id });
    if (gateRefusal !== null) {
      if (repairStart.value() === null) repairStart.set(tick());
      refusals.push({ packetId: packet.id, refusal: gateRefusal, reason: '' });
      if (attempt >= input.workOrder.budget.maxRetries) {
        refusals.push({ packetId: packet.id, refusal: { rule: REPAIR_EXHAUSTED, path: packet.id }, reason: `the packet kept refusing (${gateRefusal.rule} at ${gateRefusal.path}) within the budget` });
        unresolved.push(`${stage}: ${REPAIR_EXHAUSTED} after ${attempt + 1} attempts`);
        return { accepted: false, packet, refusal: { rule: REPAIR_EXHAUSTED, path: packet.id }, endedBy: REPAIR_EXHAUSTED };
      }
      const serialized = JSON.stringify(packet.operations);
      if (serialized === lastOperations) {
        refusals.push({ packetId: packet.id, refusal: { rule: MODEL_REPEAT_PROPOSAL, path: packet.id }, reason: 'the retry repeated the identical packet' });
        unresolved.push(`${stage}: ${MODEL_REPEAT_PROPOSAL}`);
        return { accepted: false, packet, refusal: { rule: MODEL_REPEAT_PROPOSAL, path: packet.id }, endedBy: MODEL_REPEAT_PROPOSAL };
      }
      lastOperations = serialized;
      lastRefusal = gateRefusal;
      attempt += 1;
      continue;
    }

    const human = input.humanAccept(packet.stage, packet, sourceHead);
    if (!human.accepted) {
      const refusal: Refusal = { rule: HUMAN_REFUSED, path: packet.id };
      refusals.push({ packetId: packet.id, refusal, reason: human.reason ?? 'no reason given' });
      unresolved.push(`${stage}: human refused ${packet.id}${human.reason === undefined ? '' : ` — ${human.reason}`}`);
      return { accepted: false, packet, refusal, endedBy: HUMAN_REFUSED };
    }
    void lastRefusal;
    return { accepted: true, packet, refusal: null, endedBy: null };
  }
}

export async function runModelLoop(input: LoopInput): Promise<LoopReport> {
  const engine = new LogEngine();
  const hist = new HistoryEngine();
  const stages: LoopStageResult[] = [];
  const refusals: RecordedRefusal[] = [];
  const cost: LoopCost = { inputTokens: 0, outputTokens: 0, costUsd: 0 };
  const evidence: string[] = [];
  const unresolved: string[] = [];
  const proposals: ReturnToReview['proposals'] = [];
  let endedBy: string | null = null;
  let repairTicks: number | null = null;
  let currentPlan: AppPlan | null = null;
  const repairStart = { value: null as number | null };
  const tick = (): number => input.clock();
  const head = (): string | null => headOf(hist);

  const workRefusal = validateWorkOrder(input.workOrder);
  if (workRefusal !== null) {
    endedBy = workRefusal.rule;
    refusals.push({ packetId: null, refusal: workRefusal, reason: 'the run refuses before any provider call' });
    evidence.push(`refused before provider invocation: ${workRefusal.rule} at ${workRefusal.path}`);
  } else {
    for (const stage of ['structure', 'content', 'design', 'behavior'] as const) {
      const headBefore = head();
      // The sessions run in the fixed stage order: each reads the head the previous one wrote.
      // The structure session produces the application plan; every session
      // after it receives the SAME plan, threaded by the loop.
      // eslint-disable-next-line no-await-in-loop
      const outcome = await runSession(input, foldEvents(engine.events()), stage, cost, refusals, unresolved, tick, headBefore, currentPlan, stage === 'structure', {
        value: () => repairStart.value,
        set: (t: number) => {
          repairStart.value = t;
        },
      });
      if (!outcome.accepted) {
        if (outcome.packet !== null) {
          stages.push({ stage, packetId: outcome.packet.id, accepted: false, refusal: outcome.refusal, headBefore, headAfter: head() });
          proposals.push({ stage, packetId: outcome.packet.id, accepted: false, refusal: outcome.refusal });
        }
        endedBy = outcome.endedBy ?? 'stage_stopped';
        break;
      }
      if (repairStart.value !== null) {
        repairTicks = tick() - repairStart.value;
        repairStart.value = null;
      }
      if (stage === 'structure') currentPlan = outcome.packet.plan;
      for (const op of outcome.packet.operations) {
        journalGesture(engine, tick(), op);
        hist.commit(op.name, op);
      }
      const headAfter = head();
      stages.push({ stage, packetId: outcome.packet.id, accepted: true, refusal: null, headBefore, headAfter });
      proposals.push({ stage, packetId: outcome.packet.id, accepted: true, refusal: null });
      evidence.push(`${stage} accepted op ${outcome.packet.id} at head ${headAfter ?? 'genesis'}`);
      if (stage === 'structure') {
        currentPlan = outcome.packet.plan;
        evidence.push('structure produced the application plan: ' + (currentPlan === null ? 'none' : `${currentPlan.regions.length} region(s), ${currentPlan.actions.length} action(s), ${currentPlan.states.length} state(s), ${currentPlan.responsive.join('/')} widths`));
      }
    }
  }

  // The publish preflight: a session with NO operations declares the artifact
  // deterministic and reopenable. Nothing journals; the gate reads twice.
  // The plan evidence gates run FIRST — a fold that does not evidence the
  // plan's regions, actions, or states, or that fails the runtime evaluation
  // (unbound wire, unsatisfiable layout, action that does not fire), refuses
  // publish by name BEFORE the provider call and BEFORE any artifact bytes.
  let publishDeterministic = false;
  let reopenFolds = false;
  let artifact: Uint8Array | null = null;
  const logBeforePreflight = engine.events();
  if (endedBy === null && logBeforePreflight.trim() !== '') {
    const gate = deadlinePassed(input.workOrder, tick()) ?? budgetSpendExhausted(input.workOrder, cost);
    if (gate !== null) {
      endedBy = gate.rule;
      refusals.push({ packetId: null, refusal: gate, reason: 'the gate stops the preflight before the provider call' });
      unresolved.push(`publish-preflight: ${gate.rule} at ${gate.path}`);
    } else {
      const preview = foldEvents(logBeforePreflight);
      const planRefusals = currentPlan === null
        ? [{ rule: BRIEF_UNPLANNED, path: 'plan' }]
        : evaluatePlanEvidence(preview, currentPlan);
      const runtimeRefusals = currentPlan === null ? [] : evaluateRuntimeEvidence(preview, currentPlan);
      const evidenceRefusals = planRefusals.length > 0 ? planRefusals : runtimeRefusals;
      if (evidenceRefusals.length > 0) {
        // Publish refuses by name with the missing plan path — every failed
        // plan item is recorded, the first names the endedBy, and NO provider
        // call and NO artifact byte exists behind a refused publish.
        for (const refusal of evidenceRefusals) {
          refusals.push({ packetId: null, refusal, reason: 'the folded document does not evidence the application plan' });
        }
        const first = evidenceRefusals[0]!;
        endedBy = first.rule;
        unresolved.push(`publish-preflight: ${first.rule} at ${first.path}`);
      } else {
        const briefPlan = planBrief(input.brief);
        let preflight: ProposalPacket;
        try {
          preflight = await proposeStaged(
            { brief: input.brief, briefPlan: 'text' in briefPlan ? briefPlan : { text: input.brief, wordCount: 0, paragraphs: [], headings: [] }, plan: currentPlan, stage: 'publish-preflight', sourceHead: head() ?? 'genesis', sourceState: preview },
            input.provider,
          );
        } catch (err) {
        if (err instanceof RefusalError) {
          endedBy = err.refusal.rule;
          refusals.push({ packetId: null, refusal: err.refusal, reason: 'the preflight output is not the required packet' });
          unresolved.push(`publish-preflight: ${err.refusal.rule} at ${err.refusal.path}`);
        } else {
          endedBy = PROVIDER_DOWN;
          refusals.push({
            packetId: null,
            refusal: { rule: PROVIDER_DOWN, path: 'provider' },
            reason: `the provider rejected the preflight call: ${err instanceof Error ? err.message : typeof err}`,
          });
          unresolved.push(`publish-preflight: ${PROVIDER_DOWN} at provider`);
        }
      }
      if (endedBy === null) {
        if (preflight!.operations.length > 0) {
          endedBy = MODEL_PREFLIGHT_OPS;
          refusals.push({ packetId: preflight!.id, refusal: { rule: MODEL_PREFLIGHT_OPS, path: 'packet.operations' }, reason: 'a preflight session proposes nothing' });
          unresolved.push(`publish-preflight: ${MODEL_PREFLIGHT_OPS}`);
        } else {
          try {
            const packet = { projectId: input.workOrder.project, target: input.target, log: logBeforePreflight, assets: {}, preview };
            const first = createPublishArtifact(packet);
            const second = createPublishArtifact(packet);
            publishDeterministic = bytesEqual(first, second);
            artifact = first;
            const unpacked = unpackPublishArtifact(first);
            reopenFolds = statesEqual(foldEvents(unpacked.log), preview);
            if (publishDeterministic && reopenFolds) {
              evidence.push(`publish-preflight passed: ${first.byteLength} bytes, deterministic, reopens to the same fold`);
              stages.push({ stage: 'publish-preflight', packetId: null, accepted: true, refusal: null, headBefore: head(), headAfter: head() });
            } else {
              endedBy = 'publish_preflight_failed';
              refusals.push({ packetId: null, refusal: { rule: 'publish_preflight_failed', path: 'artifact' }, reason: 'publish or reopen refused' });
              unresolved.push('publish-preflight: publish_preflight_failed');
            }
          } catch (err) {
            // The pack seam refuses by name (rung-10: version-as-data,
            // preview drift, fingerprint) — the preflight refuses by that
            // name with zero bytes, never an uncaught throw. A non-seam
            // error maps to the shared publish_refused fallback; a raw
            // message never poses as a rule (the FINDING-2 class).
            const rule = publishRefusalRule(err);
            endedBy = rule;
            refusals.push({ packetId: null, refusal: { rule, path: 'artifact' }, reason: 'the pack seam refused the preflight' });
            unresolved.push(`publish-preflight: ${rule}`);
          }
        }
      }
      }
    }
  }

  const finalLog = canonicalizeLog(engine.events());
  // The persist seam (sweep-7 class, closed at rung-07 and the shell): a
  // rejected write is named persist_failed — the report returns with the
  // in-memory log authoritative and the store's last settled snapshot
  // intact; the retry belongs to the next settle point, never an unhandled
  // rejection.
  try {
    await input.store.write(finalLog);
  } catch (err) {
    refusals.push({
      packetId: null,
      refusal: { rule: 'persist_failed', path: 'log' },
      reason: `the store rejected the write: ${err instanceof Error ? err.message : typeof err}`,
    });
    unresolved.push('persist: persist_failed at log');
    evidence.push('persist refused: persist_failed — the log stays authoritative in this report');
  }

  const nextAction = recommendNextAction(input.workOrder, {
    refused: refusals.map((r) => r.refusal.rule),
    accepted: proposals.filter((p) => p.accepted).map((p) => p.stage),
    endedBy,
  });

  const returnToReview: ReturnToReview = {
    beforeHead: input.workOrder.sourceHead,
    afterHead: head(),
    proposals,
    evidence,
    cost: { ...cost },
    unresolved,
    nextAction,
  };

  const repairIsCheaperThanManual = repairTicks !== null ? repairTicks * CLOCK_UNIT_MS < MANUAL_REPAIR_BASELINE_MS : false;

  engine.free();
  hist.free();
  return {
    stages,
    log: finalLog,
    state: finalLog.trim() === '' ? null : foldEvents(finalLog),
    artifact,
    publishDeterministic,
    reopenFolds,
    refusals,
    cost,
    returnToReview,
    repairTicks,
    repairIsCheaperThanManual,
    plan: currentPlan,
  };
}
