//! apps/rung-07/document.ts — the two-device document (openspec/changes/
//! rung-07, spec §1). One root, a value node (wire verb) and a position node
//! (point verb) — ordinary document data on the v0.1.0 log, nothing about a
//! second device changes the event spelling. Every device page seeds its own
//! local log store from this same base document; after the convergence
//! sequence both devices fold the same canonical log to the same state.

import { LogEngine, type Kind } from '../../ts/canvas/binding.ts';

/** The demo document's address book — the contract document.ts builds and
 *  runtime.ts reads. Paths, not values: every value read goes through
 *  `fold(events)` at runtime. */
export const ROOT = 'rung07';
export const VALUE_PATH = 'rung07/value';
export const POINT_PATH = 'rung07/position';

/** The relay project id: one project for the demo, the same id both devices
 *  sync under (T20 — the project name is the only identity the relay knows). */
export const PROJECT = 'rung07';

/** The base document as canonical log events: root, value node, position
 *  node — every node a gesture. The same event stream a single-device rung
 *  journals; a device's log is this base plus its own writes. */
export function buildDeviceLog(): string {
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
  gesture(VALUE_PATH, { tag: 1, value: 0 });
  gesture(POINT_PATH, { tag: 1, x: 0, y: 0 });

  const log = engine.events();
  engine.free();
  return log;
}
