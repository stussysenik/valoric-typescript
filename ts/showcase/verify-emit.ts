//! GS-5 CLI driver — invoked by `apps/showcase/verify-emit.sh`. Measures the
//! GS-4 mechanical reward, journals a showcase generation record (verdict is
//! user-owned and defaults to `pending`), writes a deterministic review packet,
//! and prints the spec-mandated verdict line + packet path. Exits 0 even when
//! the verdict is `pending` — the gate is mechanical; the verdict is the
//! user's (Face Law §9). The lessons delta flags a record pending > 1 session.

import { journalShowcaseGeneration } from './journal.ts';
import { pathToFileURL } from 'node:url';

async function main(): Promise<void> {
  // The clock is the caller's; a fixed timestamp makes the record idempotent
  // for a given verdict. verify-emit.sh passes it so the corpus rule holds.
  const stamp = Number(process.env.SHOWCASE_TIMESTAMP ?? 0);
  const verdictRaw = process.env.SHOWCASE_VERDICT;
  const verdict: 'accepted' | 'refused' | 'pending' | undefined =
    verdictRaw === 'accepted' || verdictRaw === 'refused' || verdictRaw === 'pending' ? verdictRaw : undefined;
  // Corpus journaling is a durable-memory act; the verify gate runs repeatably
  // without churning the corpus unless SHOWCASE_JOURNAL=1.
  const journal = process.env.SHOWCASE_JOURNAL === '1';

  const result = await journalShowcaseGeneration({
    timestamp: Number.isInteger(stamp) && stamp > 0 ? stamp : undefined,
    userVerdict: verdict,
    journalToCorpus: journal,
  });

  console.log(`USER_VERDICT: ${result.verdict}`);
  console.log(result.record.mechanical.rewardLine);
  console.log(`REVIEW_PACKET: ${result.packetPath}`);
  if (journal) console.log(`CORPUS_RECORD: ${result.recordPath}`);
  // Exit 0 even when pending — the gate is mechanical, the verdict is user-owned.
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error('verify-emit failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
