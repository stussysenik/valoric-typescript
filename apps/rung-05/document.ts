//! apps/rung-05/document.ts — the list document (openspec/changes/rung-05,
//! spec §1). One root, one list node, one pinned resource schema. The rows
//! are ordinary document data: a refresh journals each adopted row as an
//! ordinary node under the list — the row's name is its path (DOP: the log
//! holds numbers, strings live in node paths, exactly as wires and expr
//! targets spell them), the row's fields are the node's i64 fields. The
//! seam (ts/resource.ts, closed) is the typed boundary the snapshot crosses;
//! it is never a second definition of the rows. No new grammar, no new
//! event kind — this document is ordinary events on the v0.4.0 log.

import { LogEngine, type Kind } from '../../ts/canvas/binding.ts';

/** The list document's address book — the contract document.ts builds and
 * runtime.ts reads. Paths, not values: every value read goes through
 * `fold(events)` at runtime. */
export const ROOT = 'rung05';
export const LIST_PATH = 'rung05/list';
export const RESOURCE_ID = 'rung05:rows';

/** The pinned resource schema: document data, pinned here, passed to the
 * seam unchanged (ts/resource.ts law). The list node carries the version;
 * the typed fields are the seam's schema-check contract. */
export const LIST_SCHEMA = { version: 1, fields: { name: 'string', count: 'number' } } as const;

/** The list document as canonical log events: root, list node carrying the
 * pinned schema version — every node a gesture. The count of rows is a read
 * of the document's children, never stored data: a stored count would be a
 * second definition of the rows (spec §1). */
export function buildListLog(): string {
  const engine = new LogEngine();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'human', kind, path, fields);
    t += 1;
  };
  const gesture = (path: string, fields: Readonly<Record<string, number>>): void => {
    append('mark_open', path, {});
    append('set', path, fields);
    append('mark_close', path, {});
  };

  gesture(ROOT, { tag: 0 });
  gesture(LIST_PATH, { tag: 3, schemaVersion: 1 });

  const log = engine.events();
  engine.free();
  return log;
}
