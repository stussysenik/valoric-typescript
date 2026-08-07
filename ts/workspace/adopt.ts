//! The sync adoption law (rung-07 spec §4, T23): merged bytes pass the
//! grammar gate BEFORE any local byte changes. The shell's Sync action
//! adopts through this seam — a refusal names the rule and the local store
//! never sees the refused bytes (lane-25 P1, PM-03 route for lane 01).
//!
//! Mirror of apps/rung-07/runtime.ts `adopt` (the spec model): replay the
//! merged log into a fresh engine, rebuild the DAG on a fresh history, and
//! only when the rebuild is refusal-free do we persist and hand the engines
//! back. A refusal frees the scratch and changes zero bytes.

import { LogEngine, HistoryEngine, RefusalError, type Refusal } from '../canvas/binding.ts';
import { replayLog, rebuildDag, saveDocument, type PersistIo } from '../persist.ts';

export interface Adoption {
  engine: LogEngine;
  hist: HistoryEngine;
}

export type AdoptOutcome = { refusal: Refusal } | { adoption: Adoption };

/** Adopt a merged log through the reopen path. The merged bytes pass the
 * grammar gate before any byte of the local store changes; a refusal keeps
 * the caller's engine and store untouched. A merged body that does not
 * replay (a corrupt line — FORMAT §1) refuses by name too, so the shell's
 * sync line never falls to an unnamed 'sync failed' (audit breach 3). A
 * store that rejects the persist refuses `persist_failed` by name — the
 * io-failure class never escapes the seam unnamed (sweep 7 FINDING 2). */
export async function adoptMerged(io: PersistIo, merged: string): Promise<AdoptOutcome> {
  const engine = new LogEngine();
  const hist = new HistoryEngine();
  try {
    replayLog(merged, engine);
    const refusal = rebuildDag(engine, hist);
    if (refusal !== null) {
      engine.free();
      hist.free();
      return { refusal };
    }
  } catch (err) {
    engine.free();
    hist.free();
    // The parse class (a lying relay, a torn line) refuses by the FORMAT §1
    // name — never the raw JSON.parse text (sweep-6 FINDING 2). A grammar
    // RefusalError carries its own named refusal.
    const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
    return { refusal };
  }
  try {
    await saveDocument(io, engine.events());
  } catch {
    engine.free();
    hist.free();
    // The store keeps its last settled snapshot; the in-memory engines are
    // discarded — the caller's log is untouched and the next sync retries.
    return { refusal: { rule: 'persist_failed', path: '' } };
  }
  return { adoption: { engine, hist } };
}
