//! apps/rung-10/document.ts — the demo document whose version is document
//! data (spec §1: "the pack reads the version the way it reads the log").
//! The document is built by journaling typed events through the log engine
//! with a supplied clock, then folding through the core — the same path a
//! real session takes, deterministic under node. The version lives at
//! `meta/version` as {major, minor, patch} fields; no caller ever spells it.

import { LogEngine, foldEvents } from '../../ts/canvas/binding.ts';
import type { State } from '../../ts/index.ts';

/** The document path that carries the project version (typed, in the log). */
export const VERSION_PATH = 'meta/version';

export interface LandingDocument {
  readonly log: string;
  readonly state: State;
  readonly version: string;
}

/** One gesture on the log: mark-open, per-path writes, mark-close — the
 *  same shape launch.ts journals, without reading the wall clock. */
function journal(engine: LogEngine, t: number, writes: ReadonlyArray<[string, Record<string, number>]>): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  for (const [path, fields] of writes) {
    engine.append(t, 'human', 'set', path, fields);
  }
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** The frozen demo document: a one-page landing with a version node and a
 *  content tree — hero title, hero body, one action row. Grammar-valid by
 *  construction (integer fields, plain box paths, a layout constraint). */
export function buildLandingDocument(): LandingDocument {
  const engine = new LogEngine();
  journal(engine, 1, [
    [VERSION_PATH, { tag: 1, major: 0, minor: 1, patch: 0 }],
    ['box/hero', { tag: 0, x: 64, y: 32, w: 560, h: 120 }],
    ['hero/title', { tag: 0, value: 0 }],
    ['hero/body', { tag: 0, value: 1 }],
    ['box/action', { tag: 0, x: 64, y: 168, w: 180, h: 48 }],
    ['action/label', { tag: 0, value: 2 }],
    ['layout:box/hero', { min_w: 280, max_w: 560, inset_l: 16, inset_r: 16 }],
  ]);
  const log = engine.events();
  engine.free();
  return { log, state: foldEvents(log), version: '0.1.0' };
}

/** The version, read the way the log is read — from the folded state. */
export function documentVersion(state: State): string | null {
  const fields = state[VERSION_PATH];
  if (fields === undefined) return null;
  const major = fields['major'];
  const minor = fields['minor'];
  const patch = fields['patch'];
  if (major === undefined || minor === undefined || patch === undefined) return null;
  return `${major}.${minor}.${patch}`;
}
