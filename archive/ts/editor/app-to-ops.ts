//! App → Ops bridge: the editor commits a parsed `App`, but the document seam
//! (`log.append`, `journalOp`) speaks field-level events. This module is the
//! only translation between the two — without it the editor's commit would be a
//! private mutation instead of a document event (`edit_not_document_event`,
//! spec CE-3). It is the same mark_open/set/mark_close path a canvas gesture
//! takes; the editor is a verb on the same document, not a second model.
//!
//! Incremental by construction: it diffs the prior committed `App` against the
//! next one and emits only changed paths, so one editor commit = one gesture's
//! worth of events and one undo step. A `prev` of `null` rebuilds the whole
//! document from an empty log (the open-project path).

import type { App } from '../ir/toApp.ts';
import { renderState } from '../ir/render-state.ts';
import type { Op } from '../index.ts';

// `renderState` emits string content as EMPTY-field paths
// (`content:<id>/<pct-encoded>`). `fold` drops empty-field paths, so a content
// marker would vanish from the log and `toApp` could not reconstruct the text.
// `toApp` reads content from the PATH suffix and ignores a path's fields
// entirely, so a single constant marker field carries the path through the log
// without disturbing any reader. This is the only place that knows content
// needs a witness field.
const CONTENT_MARKER = 1;

interface FieldPatch {
  readonly sets: Record<string, number>;
  readonly removes: Record<string, null>;
}

function patchFor(next: Record<string, number> | undefined): FieldPatch | null {
  // A content path is authored empty; give it a witness field so `fold` keeps
  // the path. Everything else is carried verbatim.
  if (next === null || next === undefined) return null;
  const sets: Record<string, number> = {};
  for (const [k, v] of Object.entries(next)) sets[k] = v;
  if (Object.keys(sets).length === 0) sets['v'] = CONTENT_MARKER;
  return { sets, removes: {} };
}

function diffFieldPatches(
  prevState: Record<string, Record<string, number>>,
  nextState: Record<string, Record<string, number>>,
): { sets: Record<string, Record<string, number>>; removes: Record<string, Record<string, null>> } {
  const sets: Record<string, Record<string, number>> = {};
  const removes: Record<string, Record<string, null>> = {};
  const seen = new Set<string>();
  for (const [path, fields] of Object.entries(nextState)) {
    seen.add(path);
    const prev = prevState[path];
    if (prev === undefined) {
      // New path (or an empty-field content marker now given a witness).
      const patch = patchFor(fields);
      if (patch !== null) sets[path] = patch.sets;
      continue;
    }
    // Changed fields on an existing path.
    let changed = false;
    const s: Record<string, number> = {};
    for (const [k, v] of Object.entries(fields)) {
      if (prev[k] !== v) { s[k] = v; changed = true; }
    }
    for (const k of Object.keys(prev)) {
      if (!(k in fields)) { changed = true; }
    }
    if (!changed) continue;
    // A content path that existed before still needs its witness present.
    if (Object.keys(s).length === 0) s['v'] = CONTENT_MARKER;
    sets[path] = s;
  }
  // Paths present before but gone now → remove (null every prior field).
  for (const [path, fields] of Object.entries(prevState)) {
    if (seen.has(path)) continue;
    const r: Record<string, null> = {};
    for (const k of Object.keys(fields)) r[k] = null;
    if (Object.keys(r).length === 0) r['v'] = null; // content-path witness
    removes[path] = r;
  }
  return { sets, removes };
}

/**
 * Diff two committed `App`s into a single `Op` that transforms the document
 * from `prev` to `next` through the shared event seam. `prev === null` emits a
 * full rebuild from an empty log. Pure and deterministic — no log, no clock.
 */
export function diffApps(prev: App | null, next: App, name = 'editor'): Op {
  const prevState = prev === null ? {} : renderState(prev);
  const nextState = renderState(next);
  const { sets, removes } = diffFieldPatches(prevState, nextState);

  const fwd: Record<string, Record<string, number | null>> = {};
  const inv: Record<string, Record<string, number | null>> = {};
  for (const [path, fields] of Object.entries(sets)) {
    fwd[path] = fields;
    // Inverse: restore the prior value (or null if the path was new).
    const prior = prevState[path];
    const r: Record<string, number | null> = {};
    for (const k of Object.keys(fields)) r[k] = prior ? (prior[k] ?? null) : null;
    inv[path] = r;
  }
  for (const [path, fields] of Object.entries(removes)) {
    fwd[path] = fields;
    // Inverse: re-add the prior fields.
    const prior = prevState[path] ?? {};
    const r: Record<string, number | null> = {};
    for (const k of Object.keys(fields)) r[k] = prior[k] ?? null;
    inv[path] = r;
  }

  return {
    id: `editor:${name}`,
    name,
    fwd: fwd as Op['fwd'],
    inv: inv as Op['inv'],
    from: 0,
    to: 0,
  };
}
