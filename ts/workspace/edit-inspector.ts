//! ts/workspace/edit-inspector.ts — the inspector field writer (edit wave
//! lane 3, openspec/changes/edit/specs/edit-inspector). A value the inspector
//! shows is a value the inspector can change: a focused leaf field, typed,
//! journaled as ONE set op through the same append path a gesture uses,
//! refused by name before any append. The inspector is a writer projection of
//! the folded state — never a form with its own model.

import type { Op, State } from '../index.ts';

export const INSPECTOR_REFUSALS = {
  notEditable: 'edit_inspector_not_editable',
  outOfBounds: 'edit_inspector_out_of_bounds',
} as const;

export interface FieldBounds {
  readonly min: number;
  readonly max: number;
}

/** The declared bounds for the editable leaf fields — one table, the lane's
 * own spelling of the field types the inspector can commit. A field with no
 * row is not editable by the inspector. */
export const FIELD_BOUNDS: Readonly<Record<string, FieldBounds>> = {
  x: { min: -10000, max: 10000 },
  y: { min: -10000, max: 10000 },
  w: { min: 1, max: 10000 },
  h: { min: 1, max: 10000 },
  at: { min: 0, max: 100000 },
  duration: { min: 1, max: 100000 },
  curve: { min: 0, max: 3 },
  start: { min: -100000, max: 100000 },
  end: { min: -100000, max: 100000 },
} as const;

/** A structured (non-leaf) row refuses editing by name. A node is structured
 * when it owns children — a nested shape the inspector shows but cannot
 * type. */
export function isStructuredNode(state: State, path: string): boolean {
  for (const other of Object.keys(state)) {
    if (other.startsWith(`${path}/`)) return true;
  }
  return false;
}

export type CommitFieldResult =
  | { readonly kind: 'refusal'; readonly refusal: { readonly rule: string; readonly path: string } }
  | { readonly kind: 'op'; readonly op: Op }
  | { readonly kind: 'noop' };

/** The typed commit: ONE set op on the leaf, refused by name before it is
 * journaled. `bounds` is the row's declared bound (the wiring passes
 * FIELD_BOUNDS[field]); a structured node or an out-of-bounds value refuses
 * and the document stays byte-identical. A no-change commit is not an op —
 * fwd == inv would make the DAG's undo re-apply instead of remove. */
export function commitField(
  state: State,
  path: string,
  field: string,
  value: number,
  bounds: FieldBounds | null,
): CommitFieldResult {
  if (bounds === null || isStructuredNode(state, path)) {
    return { kind: 'refusal', refusal: { rule: INSPECTOR_REFUSALS.notEditable, path } };
  }
  const rounded = Math.round(value);
  if (rounded < bounds.min || rounded > bounds.max) {
    return { kind: 'refusal', refusal: { rule: INSPECTOR_REFUSALS.outOfBounds, path } };
  }
  const live = state[path]?.[field];
  if (live === rounded) {
    return { kind: 'noop' };
  }
  const op: Op = {
    id: '',
    name: 'edit:field',
    fwd: { [path]: { [field]: rounded } },
    inv: { [path]: { [field]: live ?? null } },
    from: 0,
    to: 0,
  };
  return { kind: 'op', op };
}
