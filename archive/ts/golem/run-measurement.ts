/* eslint-disable no-await-in-loop */
import { propose, FROZEN_PROMPTS } from './index.ts';
import { initWasm, validateOpAgainstState } from '../canvas/binding.ts';

async function run() {
  await initWasm();
  console.log("=== Golem Rejection Rate Measurement ===");
  let refused = 0;
  const total = FROZEN_PROMPTS.length;

  for (const prompt of FROZEN_PROMPTS) {
    try {
      const op = await propose(prompt, {});
      const refusal = validateOpAgainstState({}, op);
      if (refusal) {
        refused++;
        console.log(`  REFUSED: "${prompt}" -> ${refusal.path}: ${refusal.rule}`);
      } else {
        console.log(`  PASSED:  "${prompt}"`);
      }
    } catch (err: unknown) {
      refused++;
      const detail = err instanceof Error ? err.message : typeof err === 'string' ? err : String(err);
      console.log(`  ERROR:   "${prompt}" -> ${detail}`);
    }
  }

  const rate = (refused / total) * 100;
  console.log(`Golem Rejection Rate: ${rate.toFixed(1)}% (${refused} refused out of ${total})`);
}

run().catch((err) => {
  console.error("Measurement failed:", err);
  process.exit(1);
});
