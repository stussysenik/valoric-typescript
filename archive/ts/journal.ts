//! ts/journal.ts — the one journaling law (removal, openspec/changes/removal §4.2).
//! Any op — sets and removals alike — is journaled as ONE gesture on the log:
//! mark-open, per-path set/remove events, mark-close. Coalescing groups a
//! gesture into one op, so a reloaded DAG validates and undoes the whole op at
//! once, and no partial expression tree can enter the log.

import type { LogEngine } from './canvas/binding.ts';
import type { Op, Writer } from './index.ts';

/** Journals any op as one gesture. `fwd` values become `set` events; nulls
 * become `remove` events (the delete verb); an empty per-path patch journals
 * nothing. The gesture carries no partial writes by construction. */
export function journalOp(log: LogEngine, writer: Writer, op: Op): void {
  const t = Date.now();
  log.append(t, writer, 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    const setKeys = Object.keys(sets);
    const removeKeys = Object.keys(removes);
    if (setKeys.length > 0) log.append(t, writer, 'set', path, sets);
    if (removeKeys.length > 0) log.append(t, writer, 'remove', path, removes);
  }
  log.append(t, writer, 'mark_close', 'doc', {});
}
