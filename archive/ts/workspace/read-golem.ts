//! ts/workspace/read-golem.ts — the READ series lane 3 (openspec/changes/read
//! specs/read-golem/spec.md, VISION §5, PRODUCT-FULL §6): the model proposal
//! read. The log answers, as a pure query, what the model proposed and what
//! got rejected — accepted proposals are journaled golem ops (w: "golem",
//! shell.ts acceptAspectProposal), refusals are byte-neutral and carried by
//! the caller's proposal records. The derivation cross-checks the two so the
//! read and the log cannot drift. Provider-agnostic: derived from the log,
//! never from the live model.
//!
//! Refusals by name: read_golem_unanalyzable (a log the analysis seam refuses
//! — the seam is the ONE analyzer), read_golem_count_mismatch (accepted
//! proposals disagree with the journaled golem ops); the lint refusals
//! read_invented_metric and read_second_history guard the panel layer. This
//! module derives or refuses by name — it never estimates.

import { analyzeEvents, coalesceEvents, RefusalError } from '../canvas/binding.ts';
import type { Event } from '../index.ts';

export type ProposalOutcome = 'accepted' | 'refused' | 'pending';

export interface ProposalRecord {
  /** The prompt, or the proposal's journaled identity. */
  readonly prompt: string;
  readonly outcome: ProposalOutcome;
  /** The named refusal rule, when refused. */
  readonly rule?: string;
  readonly path?: string;
}

export interface GolemRead {
  readonly accepted: number;
  readonly refused: number;
  readonly pending: number;
  readonly total: number;
  readonly rejectionRatePct: number;
  /** The distinct named refusal rules, in record order. */
  readonly refusalRules: readonly string[];
  /** "N accepted / M refused / T total" — the raw counts always beside the rate. */
  readonly summary: string;
}

function parseEvents(logStr: string): readonly Event[] {
  return logStr
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Event);
}

/** The journaled golem op count: coalesced ops whose opening event is a golem
 *  write. The shell journals accepted proposals as w: "golem" gestures — one
 *  accepted proposal, one journaled op. */
function golemOpCount(logStr: string): number {
  const events = parseEvents(logStr);
  let count = 0;
  for (const op of coalesceEvents(logStr)) {
    const first = events[op.from];
    if (first !== undefined && first.w === 'golem') count++;
  }
  return count;
}

/** The golem read: proposal outcomes from the records, cross-checked against
 *  the journaled golem ops. Pure and deterministic — same log and records,
 *  same numbers, every run. */
export function readGolem(logStr: string, proposals: readonly ProposalRecord[]): GolemRead {
  try {
    analyzeEvents(logStr);
  } catch {
    // The analysis seam's guard is the one analyzer — the read never re-derives it.
    throw new RefusalError({ rule: 'read_golem_unanalyzable', path: '' });
  }

  const accepted = proposals.filter((p) => p.outcome === 'accepted').length;
  if (accepted !== golemOpCount(logStr)) {
    throw new RefusalError({ rule: 'read_golem_count_mismatch', path: '' });
  }

  const refused = proposals.filter((p) => p.outcome === 'refused').length;
  const pending = proposals.filter((p) => p.outcome === 'pending').length;
  const total = proposals.length;
  const rejectionRatePct = total === 0 ? 0 : (refused / total) * 100;
  const refusalRules = [
    ...new Set(
      proposals
        .filter((p) => p.outcome === 'refused' && p.rule !== undefined)
        .map((p) => p.rule as string),
    ),
  ];

  return {
    accepted,
    refused,
    pending,
    total,
    rejectionRatePct,
    refusalRules,
    summary: `${accepted} accepted / ${refused} refused / ${total} total (${rejectionRatePct.toFixed(1)}%, ${refused}/${total})`,
  };
}

/** The panel's print: the raw-count rate and the rules, never a paraphrase. */
export function formatGolem(read: GolemRead): string {
  const lines = [`golem read: ${read.summary}`];
  if (read.refusalRules.length > 0) {
    lines.push(`golem read: refusal rules: ${read.refusalRules.join(', ')}`);
  }
  return lines.join('\n');
}
