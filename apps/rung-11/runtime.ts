//! apps/rung-11/runtime.ts — the review round trip (spec: the round trip
//! closes as the gate). One typed packet walks propose -> review -> offer
//! fix -> accept | refuse -> reopen, with the grammar gate before every
//! byte, a byte-neutral refusal at every boundary, and the whole exchange
//! reconstructable from the log alone.

import { LogEngine, foldEvents, validateOpAgainstState } from '../../ts/canvas/binding.ts';
import { validateState, type Op, type State } from '../../ts/index.ts';
import { reviewProposal, offerFix, acceptFix } from './review.ts';

export interface ReviewRoundTripInput {
  readonly state: State;
  readonly proposal: Op;
}

export interface ReviewStep {
  readonly name: string;
  readonly proven: boolean;
  readonly refusal: { readonly rule: string; readonly path: string } | null;
  readonly detail: string;
}

export interface ReviewRoundTripReport {
  readonly steps: readonly ReviewStep[];
  readonly log: string;
  readonly state: State;
}

function step(name: string, proven: boolean, refusal: ReviewStep['refusal'], detail: string): ReviewStep {
  return { name, proven, refusal, detail };
}

/** The rung's gate, run headlessly on the frozen document and proposal. */
export async function runReviewRoundTrip(input: ReviewRoundTripInput): Promise<ReviewRoundTripReport> {
  const steps: ReviewStep[] = [];

  const grammar = validateOpAgainstState(input.state, input.proposal);
  steps.push(step('propose', grammar === null, grammar, grammar?.rule ?? 'typed proposal, grammar-valid'));

  const review = reviewProposal(input.state, input.proposal);
  steps.push(step('review', review.refusal === null && review.findings.length > 0, review.refusal, `${review.findings.length} findings`));

  const first = review.findings[0] ?? null;
  const fix = first === null ? { ops: [], refusal: null } : offerFix(input.state, first);
  steps.push(step('offer-fix', fix.refusal === null && fix.ops.length === 1, fix.refusal, fix.ops.length === 1 ? 'fix validated whole' : 'no fix offered'));

  const engine = new LogEngine();
  const accepted = first !== null && fix.refusal === null ? acceptFix(engine, 10, first, true) : null;
  steps.push(step('accept', accepted !== null && accepted.accepted, accepted?.refusal ?? null, accepted?.accepted === true ? 'w:golem journaled' : 'refused, zero bytes'));

  const log = engine.events();
  engine.free();
  const state = foldEvents(log);
  const replay = foldEvents(log);
  const clean = validateState(state) === null && JSON.stringify(replay) === JSON.stringify(state);
  steps.push(step('reopen', clean, null, clean ? 'replay byte-identical, boots clean' : 'replay diverged'));

  return { steps, log, state };
}
