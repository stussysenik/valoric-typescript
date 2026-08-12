//! edit-undo — undo/redo as registry commands (edit wave lane 8).
//!
//! The falsifiable claim: `edit.undo` and `edit.redo` are commands in the
//! registry, reachable from every page by id and by keyboard (⌘Z/⇧⌘Z), bound
//! to the same DAG walk the history dock's buttons use — one implementation,
//! two surfaces, no region owns them (workspace design.md: "Undo/redo are
//! commands in the registry (⌘Z/⇧⌘Z, edit wave) — commands own no region").
//!
//! THE ONE-SEAM LAW: this module never re-derives the DAG. It routes by name
//! to the history seam (`ts/workspace/history.ts`'s HistoryApi shape) the
//! dock already wraps; the dock buttons and the registry commands call the
//! same functions. A command with no DAG to walk refuses `edit_undo_empty`
//! — a silent log line, zero bytes, the document unchanged.

import type { HistoryApi } from './history.ts';

export const REFUSAL_EMPTY = 'edit_undo_empty';

/** The seam: the history api the dock uses, plus the DAG arms the command
 *  checks before walking. The shell wires this to the same HistoryEngine
 *  the dock's buttons call. */
export type UndoSeam = HistoryApi & {
  canUndo(): boolean;
  canRedo(): boolean;
};

/** ⌘Z — reverts the newest op through the seam. An empty DAG refuses by
 *  name and appends zero bytes. Returns the refusal name, or null. */
export function editUndo(seam: UndoSeam): string | null {
  if (!seam.canUndo()) {
    console.warn(REFUSAL_EMPTY);
    return REFUSAL_EMPTY;
  }
  seam.undo();
  return null;
}

/** ⇧⌘Z — re-applies the undone op through the same seam. */
export function editRedo(seam: UndoSeam): string | null {
  if (!seam.canRedo()) {
    console.warn(REFUSAL_EMPTY);
    return REFUSAL_EMPTY;
  }
  seam.redo();
  return null;
}
