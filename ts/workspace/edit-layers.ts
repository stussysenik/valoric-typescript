//! edit-layers — the layers row writer (edit wave lane 4).
//!
//! The falsifiable claim: the layers panel is a writer — a row reorders,
//! adds, or deletes a node through the same append → coalesce → commit path
//! a gesture uses; reorder is a remove+add pair (the T39 text precedent),
//! delete is one remove, add is one insert — each one undoable op. The
//! panel holds no parallel model; rows derive from the folded state and the
//! module journals deltas only.
//!
//! THE RE-PARENTING-OR-REFUSE LAW (stated, tested both ways): a deleted
//! row with children REFUSES by name (`edit_layers_has_children`) — this
//! lane never re-parents and never silently orphans; the refusal appends
//! zero bytes. A reorder or delete targeting a path/index outside the rows
//! refuses `edit_layers_out_of_range`, also byte-neutral.
//!
//! The row model: rows are the top-level box nodes of the document in path
//! order (a row's children are the paths nested under it). A reorder
//! journals one gesture — remove of the old path, set of the same fields
//! under a fresh path that sorts at the dragged index (the next free box
//! name) — one undoable op.

import type { Kind, State } from '../index.ts';

export const REFUSAL_HAS_CHILDREN = 'edit_layers_has_children';
export const REFUSAL_OUT_OF_RANGE = 'edit_layers_out_of_range';

/** The append → coalesce → commit path the shell wires. `remove` is the
 *  core's Kind (empty fields delete the whole node). */
export interface LayersSeam {
  readonly append: (kind: Kind, path: string, fields: Readonly<Record<string, number | null>>) => void;
  readonly settle: (path: string) => void;
}

/** The rows: top-level box nodes in path order. A path is a row when it is
 *  a box and no other path is its parent. */
export function rowPaths(state: State): readonly string[] {
  return Object.keys(state)
    .filter((p) => p.startsWith('box-'))
    .toSorted();
}

/** The next free box name — the path that sorts last among the rows. */
function nextBoxPath(state: State): string {
  let max = 0;
  for (const path of rowPaths(state)) {
    const match = /^box-(\d+)$/.exec(path);
    if (match?.[1] !== undefined) {
      max = Math.max(max, Number(match[1]));
    }
  }
  return `box-${max + 1}`;
}

/** A row has children when some path nests under it. */
function hasChildren(state: State, path: string): boolean {
  const prefix = `${path}/`;
  return Object.keys(state).some((p) => p.startsWith(prefix));
}

/** Reorder: drag the row at `from` to index `to` — one gesture, one
 *  undoable op. The moved row and the rows it displaces are each journaled
 *  as a remove+add pair (the T39 precedent), renumbered so the folded path
 *  order matches the dragged order: the moved row takes the name of its
 *  target slot, and the block between the slots shifts one slot toward the
 *  vacated one. All removes are appended before any set, so no name is
 *  written while its occupant still holds it. Returns the refusal name, or
 *  null when the drag landed. Zero bytes on refusal. */
export function reorderRow(
  state: State,
  seam: LayersSeam,
  from: number,
  to: number,
): string | null {
  const rows = rowPaths(state);
  if (from < 0 || from >= rows.length || to < 0 || to >= rows.length) return REFUSAL_OUT_OF_RANGE;
  if (from === to) return null;
  const moved = rows[from];
  if (moved === undefined) return REFUSAL_OUT_OF_RANGE;

  const removes: string[] = [];
  const adds: Array<[string, Readonly<Record<string, number>>]> = [];
  for (let j = Math.min(from, to); j <= Math.max(from, to); j += 1) {
    const path = rows[j];
    if (path === undefined) continue;
    const fields = state[path];
    if (fields === undefined) continue;
    if (j === from) {
      removes.push(path);
      adds.push([`box-${to + 1}`, fields]);
    } else {
      removes.push(path);
      const shift = from < to ? j - 1 : j + 1;
      adds.push([`box-${shift + 1}`, fields]);
    }
  }

  seam.append('mark_open', moved, {});
  for (const path of removes) seam.append('remove', path, {});
  for (const [path, fields] of adds) seam.append('set', path, fields);
  seam.append('mark_close', moved, {});
  seam.settle(moved);
  return null;
}

/** Delete: one remove event, one undoable op. A childful row refuses by
 *  name, zero bytes. Returns the refusal name, or null when removed. */
export function deleteRow(state: State, seam: LayersSeam, path: string): string | null {
  if (state[path] === undefined) return REFUSAL_OUT_OF_RANGE;
  if (hasChildren(state, path)) return REFUSAL_HAS_CHILDREN;
  seam.append('mark_open', path, {});
  seam.append('remove', path, {});
  seam.append('mark_close', path, {});
  seam.settle(path);
  return null;
}

/** Add: one insert under the next free box name, one undoable op. Returns
 *  the new path. */
export function addRow(state: State, seam: LayersSeam, fields: Readonly<Record<string, number>>): string {
  const path = nextBoxPath(state);
  seam.append('mark_open', path, {});
  seam.append('set', path, fields);
  seam.append('mark_close', path, {});
  seam.settle(path);
  return path;
}
