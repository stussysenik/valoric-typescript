//! apps/model-contract/provider.ts — the provider seam (model-contract 2.1).
//! A provider is a bounded raw-output function behind one TypeScript surface;
//! it may throw a named RefusalError (zero bytes), and its output only enters
//! the product through the boundary parser. The tape provider is the frozen
//! deterministic offline fallback — its output is raw text like any live
//! provider's, so tape and live evidence share one boundary and are never
//! confused.

import { RefusalError, hashOp } from '../../ts/canvas/binding.ts';
import { diffStates } from '../../ts/golem/index.ts';
import { MOCK_TAPE } from '../../ts/golem/index.ts';
import type { State } from '../../ts/index.ts';
import { parseProviderOutput } from './boundary.ts';
import type { ProposalPacket, ProposalStage } from './packet.ts';
import type { BriefPlan } from './brief.ts';
import type { AppPlan } from './plan.ts';

export interface ProviderRequest {
  readonly brief: string;
  readonly briefPlan: BriefPlan;
  /** The typed application plan the structure stage produced — every stage
   *  receives the SAME plan, threaded by the loop, never re-derived. */
  readonly plan: AppPlan | null;
  readonly stage: ProposalStage;
  readonly sourceHead: string;
  readonly sourceState: State;
}

export interface Provider {
  /** Raw provider output text; a named RefusalError on a refused request. */
  readonly propose: (request: ProviderRequest) => string | Promise<string>;
}

/** The frozen deterministic provider. Unknown briefs refuse `golem_no_tape`
 * at the prompt path — the same named refusal the corpus freezes. */
export class TapeProvider implements Provider {
  public propose(request: ProviderRequest): string {
    const target = MOCK_TAPE[request.brief];
    if (target === undefined) {
      throw new RefusalError({ rule: 'golem_no_tape', path: 'prompt' });
    }
    const op = hashOp({ ...diffStates(request.sourceState, target), name: 'golem', from: 0, to: 0 });
    const packet = {
      id: `tape:${request.stage}:${op.id.slice(0, 8)}`,
      stage: request.stage,
      sourceHead: request.sourceHead,
      operations: [op],
      touchedPaths: Object.keys(target),
      assumptions: ['frozen tape: MOCK_TAPE entry'],
      estimatedCost: { inputTokens: 0, outputTokens: 0, costUsd: 0 },
      summary: request.brief,
      plan: request.plan,
    };
    return JSON.stringify(packet);
  }
}

/** The seam: provider output crosses the boundary, or a named refusal is
 * rethrown as-is. The packet is the only thing that returns — raw text and
 * commentary never surface beyond this function. */
export async function proposeStaged(request: ProviderRequest, provider: Provider): Promise<ProposalPacket> {
  const raw = await provider.propose(request);
  return parseProviderOutput(raw, request.sourceState);
}
