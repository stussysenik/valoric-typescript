//! apps/model-contract/packet.ts — the typed proposal packet (model-contract
//! 2.1). One stage only, a named source head, ordered typed operations, touched
//! paths, assumptions, validation results, estimated cost, and a human-readable
//! summary. The packet is the only thing that crosses the provider boundary;
//! raw provider output never becomes document state.

import { validateOpAgainstState } from '../../ts/canvas/binding.ts';
import type { Op, Refusal, State } from '../../ts/index.ts';

export type ProposalStage = 'structure' | 'content' | 'design' | 'behavior' | 'repair' | 'publish-preflight';

export const PROPOSAL_STAGES: readonly ProposalStage[] = [
  'structure',
  'content',
  'design',
  'behavior',
  'repair',
  'publish-preflight',
];

export interface ProposalCost {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costUsd: number;
}

export interface PacketValidation {
  readonly valid: boolean;
  readonly refusals: readonly Refusal[];
}

export interface ProposalPacket {
  readonly id: string;
  readonly stage: ProposalStage;
  readonly sourceHead: string;
  readonly operations: readonly Op[];
  readonly touchedPaths: readonly string[];
  readonly assumptions: readonly string[];
  readonly validation: PacketValidation;
  readonly estimatedCost: ProposalCost;
  readonly summary: string;
}

/** Validation is derived at the boundary, never trusted from the provider.
 * Invalid ops stay in the packet (typed, visible) and refuse at the append
 * seam — zero document bytes. */
export function validateOperations(sourceState: State, operations: readonly Op[]): PacketValidation {
  const refusals: Refusal[] = [];
  for (const op of operations) {
    const refusal = validateOpAgainstState(sourceState, op);
    if (refusal !== null) refusals.push(refusal);
  }
  return { valid: refusals.length === 0, refusals };
}
