//! apps/model-contract/boundary.ts — the boundary parser (model-contract 2.1,
//! lane contract). Provider output crosses here and only here: raw text in,
//! one typed `ProposalPacket` out. A shape violation — prose, code, an
//! unknown field, a stage outside the closed set, a non-integer field — is a
//! named `model_untyped_output` refusal thrown as a `RefusalError`, and raw
//! output is never executed and never logged as document state. Validation is
//! derived at the boundary against the folded source state, never trusted
//! from the provider: invalid ops stay in the packet, typed and visible, and
//! refuse at the append seam with zero document bytes.

import { RefusalError, type State } from '../../ts/canvas/binding.ts';
import { MODEL_UNTYPED_OUTPUT } from './refusals.ts';
import type { PacketValidation, ProposalPacket, ProposalStage, ProposalCost } from './packet.ts';
import { PROPOSAL_STAGES, validateOperations } from './packet.ts';
import { isAppPlan, type AppPlan } from './plan.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Strips a single code fence, mirroring the golem boundary. */
export function cleanProviderOutput(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```[a-zA-Z]*\n/, '').replace(/\n```$/, '').trim();
  }
  return trimmed;
}

function refusal(path: string): never {
  throw new RefusalError({ rule: MODEL_UNTYPED_OUTPUT, path });
}

function isOp(value: unknown): value is Op {
  if (!isRecord(value)) return false;
  if (typeof value.name !== 'string' || value.name === '') return false;
  if (typeof value.from !== 'number' || typeof value.to !== 'number') return false;
  if (typeof value.id !== 'string') return false;
  const fwd = value.fwd;
  const inv = value.inv;
  if (!isRecord(fwd) || !isRecord(inv)) return false;
  const recordOk = (fields: Record<string, unknown>): boolean => {
    for (const [path, entries] of Object.entries(fields)) {
      if (path === '' || !isRecord(entries)) return false;
      for (const [field, fieldValue] of Object.entries(entries)) {
        if (field === '') return false;
        if (fieldValue === null) continue;
        if (typeof fieldValue !== 'number' || !Number.isInteger(fieldValue)) return false;
      }
    }
    return true;
  };
  if (!recordOk(fwd) || !recordOk(inv)) return false;
  return true;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === 'string');
}

/** The boundary refusal the wedge must print when the packet shape fails.
 * Returned, not thrown, so the live loop can record it in provenance. */
export interface BoundaryRefusal {
  readonly rule: string;
  readonly path: string;
}

/** Parses raw provider output into one typed `ProposalPacket`. Throws
 * `RefusalError` (`model_untyped_output`) on any shape violation — zero
 * document bytes, raw output never executed. Validation is derived against
 * `sourceState` at the boundary; the provider's declared validation is never
 * trusted. */
export function parseProviderOutput(raw: string, sourceState: State): ProposalPacket {
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleanProviderOutput(raw));
  } catch {
    refusal('');
  }
  if (!isRecord(parsed)) refusal('');

  const allowed = new Set([
    'id', 'stage', 'sourceHead', 'operations', 'touchedPaths', 'assumptions',
    'validation', 'estimatedCost', 'summary', 'plan',
  ]);
  for (const key of Object.keys(parsed)) {
    if (!allowed.has(key)) refusal(key);
  }

  const { id, stage, sourceHead, operations, touchedPaths, assumptions, estimatedCost, summary, plan } = parsed;

  if (typeof id !== 'string' || id === '') refusal('id');
  if (typeof stage !== 'string' || !(PROPOSAL_STAGES as readonly string[]).includes(stage)) refusal('stage');
  if (typeof sourceHead !== 'string' || sourceHead === '') refusal('sourceHead');
  if (!Array.isArray(operations) || !operations.every((op) => isOp(op))) refusal('operations');
  if (!isStringArray(touchedPaths)) refusal('touchedPaths');
  if (!isStringArray(assumptions)) refusal('assumptions');
  if (!isRecord(estimatedCost)) refusal('estimatedCost');
  for (const field of ['inputTokens', 'outputTokens', 'costUsd'] as const) {
    const v = estimatedCost[field];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) refusal(`estimatedCost.${field}`);
  }
  if (typeof summary !== 'string' || summary === '') refusal('summary');
  if (plan !== null && plan !== undefined && !isAppPlan(plan)) refusal('plan');

  const derived: PacketValidation = validateOperations(sourceState, operations as Op[]);

  return {
    id: id as string,
    stage: stage as ProposalStage,
    sourceHead: sourceHead as string,
    operations: operations as Op[],
    touchedPaths: [...(touchedPaths as string[])],
    assumptions: [...(assumptions as string[])],
    validation: derived,
    estimatedCost: estimatedCost as unknown as ProposalCost,
    summary: summary as string,
    plan: plan === undefined || plan === null ? null : (plan as AppPlan),
  };
}
