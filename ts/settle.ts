import { coalesceEvents, type HistoryEngine, type LogEngine, type Op } from './canvas/binding.ts';

/** Fold the newest complete gesture into the history DAG. */
export function settleLastOperation(log: LogEngine, hist: HistoryEngine): Op | null {
  const last = coalesceEvents(log.events()).at(-1);
  if (last === undefined) return null;
  hist.commit(last.name, last);
  return last;
}
