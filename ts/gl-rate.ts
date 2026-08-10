//! The golem rejection-rate leg (openspec/changes/golem tasks.md 5.2, VISION §10):
//! one frozen prompt set, one provider behind one interface, one honest number.

import { propose, FROZEN_PROMPTS } from './golem/index.ts';
import { initWasm, validateOpAgainstState } from './canvas/binding.ts';
import { pathToFileURL } from 'node:url';
import type { Op, State } from './index.ts';

/** One counted rejection: a named grammar refusal, or an error that made the
 *  proposal unmeasurable (an unmeasurable proposal cannot pass). */
export interface GolemRefusal {
  readonly prompt: string;
  readonly kind: 'refusal' | 'error';
  readonly rule: string;
  readonly path: string;
}

export interface GolemRate {
  readonly total: number;
  readonly refused: number;
  readonly ratePct: number;
  readonly refusals: readonly GolemRefusal[];
}

/** The leg's seams — injectable so the counting law is testable without wasm
 *  or a provider; the real `propose` and `validateOpAgainstState` are the
 *  defaults (deterministic offline on the frozen tape). */
export type ProposeFn = (prompt: string, currentState: State) => Promise<Op>;
export type ValidateFn = (state: State, op: Op) => { rule: string; path: string } | null;

export async function measureRate(
  proposeFn: ProposeFn = propose,
  validateFn: ValidateFn = validateOpAgainstState,
  currentState: State = {},
  prompts: readonly string[] = FROZEN_PROMPTS,
): Promise<GolemRate> {
  const refusals: GolemRefusal[] = [];
  /* eslint-disable no-await-in-loop — sequential by design: the measurement
     order is the frozen prompt order, and determinism is the point. */
  for (const prompt of prompts) {
    try {
      const op = await proposeFn(prompt, currentState);
      const refusal = validateFn(currentState, op);
      if (refusal) {
        refusals.push({ prompt, kind: 'refusal', rule: refusal.rule, path: refusal.path });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      refusals.push({ prompt, kind: 'error', rule: 'error', path: message });
    }
  }
  const total = prompts.length;
  const refused = refusals.length;
  const ratePct = total === 0 ? 0 : (refused / total) * 100;
  return { total, refused, ratePct, refusals };
}

/** The gate line: `verify.sh` must see exactly this shape. */
export function formatRate(rate: GolemRate): string {
  return `Golem Rejection Rate: ${rate.ratePct.toFixed(1)}% (${rate.refused} refused out of ${rate.total})`;
}

async function main(): Promise<void> {
  await initWasm();
  const rate = await measureRate();
  for (const refusal of rate.refusals) {
    const tag = refusal.kind === 'error' ? 'ERROR' : 'REFUSED';
    const detail = refusal.kind === 'refusal' ? ` -> ${refusal.path || refusal.rule}` : '';
    console.log(`  ${tag}: "${refusal.prompt}"${detail}`);
  }
  console.log(formatRate(rate));
  if (rate.total === 0) {
    throw new Error('no frozen prompts to measure');
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error('Measurement failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
