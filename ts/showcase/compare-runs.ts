//! GS-6: the two-run comparison — the smallest measurement of "does the
//! generation compound" (the dogfood rollout, SR-7.3). Two showcase runs against
//! *different* briefs, both journaled; the two records' acceptance/rejection
//! printed as a per-model acceptance signal.
//!
//! Offline-deterministic: both runs use the keyless MOCK_TAPE (VALORIC_MOCK=1),
//! so the gate never touches a live API. The two briefs pin to 0.0% rejection
//! at baseline; the signal is acceptance (gate pass/fail + mechanical reward)
//! per model. Two runs is a baseline, not a trend — a trend needs >=10 corpus
//! records (SR-7 / GENERATIVE-LOOP "exponential falsifier").

import { journalShowcaseGeneration } from './journal.ts';
import { SHOWCASE_BRIEF, SHOWCASE_BRIEF_B, type ShowcaseBrief } from '../golem/brief.ts';
import { SHOWCASE_FROZEN_PROMPTS, SHOWCASE_FROZEN_PROMPTS_B } from '../golem/index.ts';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

interface RunConfig {
  readonly model: string;
  readonly briefLabel: string;
  readonly brief: ShowcaseBrief;
  readonly prompts: readonly string[];
}

const RUNS: readonly RunConfig[] = [
  { model: 'showcase-tape', briefLabel: SHOWCASE_BRIEF.archetype, brief: SHOWCASE_BRIEF, prompts: SHOWCASE_FROZEN_PROMPTS },
  { model: 'showcase-tape-b', briefLabel: SHOWCASE_BRIEF_B.archetype, brief: SHOWCASE_BRIEF_B, prompts: SHOWCASE_FROZEN_PROMPTS_B },
];

function freshDir(name: string): string {
  const dir = join(tmpdir(), `valoric-gs6-${name}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

async function main(): Promise<void> {
  const corpusDir = freshDir('corpus');
  const packetDir = freshDir('packet');
  const stamp = 1786215120000;

  console.log('SHOWCASE COMPARE — acceptance per model (GS-6, two-run baseline)');
  // Both runs are independent (each journals to its own record) — run them in
  // parallel; the order of the printed lines is the RUNS order, not completion.
  // Zip each run with its result so the print loop never indexes two arrays.
  const pairs = await Promise.all(
    RUNS.map(async (run) => {
      const result = await journalShowcaseGeneration({
        timestamp: stamp,
        userVerdict: 'pending',
        corpusDir,
        packetDir,
        journalToCorpus: true,
        brief: run.brief,
        model: run.model,
        prompts: run.prompts,
      });
      return { run, result };
    }),
  );
  for (const { run, result } of pairs) {
    const m = result.record.mechanical;
    const accepted = result.record.gateResult === 'pass' ? 'ACCEPTED' : 'REFUSED';
    console.log(
      `  model=${run.model} brief=${run.briefLabel} ${accepted} ` +
        `${m.rewardLine} gate=${result.record.gateResult} record=${result.recordPath ?? 'none'}`,
    );
  }
  // Exit 0: the gate is the mechanical comparison; the verdict is user-owned.
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error('compare-runs failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
