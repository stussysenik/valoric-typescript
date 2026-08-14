//! Diffing mechanism for generative UI/UX.
//! When the model proposes changes, we compute the diff between the current
//! folded state and the proposed state, show it visually, and let the user
//! accept or reject. This is the core of the generative UX: the model proposes
//! events (not code), the diff is computed at the state level, and the user
//! disposes.

import type { State } from "./types.ts";

export interface FieldDiff {
  readonly field: string;
  readonly from: number | null;
  readonly to: number | null;
}

export interface NodeDiff {
  readonly path: string;
  readonly status: "added" | "removed" | "changed";
  readonly fields: ReadonlyArray<FieldDiff>;
}

export interface Diff {
  readonly added: ReadonlyArray<NodeDiff>;
  readonly removed: ReadonlyArray<NodeDiff>;
  readonly changed: ReadonlyArray<NodeDiff>;
  readonly unchanged: number;
}

/** Compute the diff between current and proposed state. Pure function. */
export function diffStates(current: State, proposed: State): Diff {
  const currentPaths = Object.keys(current);
  const proposedPaths = Object.keys(proposed);
  const currentSet = new Set(currentPaths);
  const proposedSet = new Set(proposedPaths);

  const added: NodeDiff[] = [];
  const removed: NodeDiff[] = [];
  const changed: NodeDiff[] = [];
  let unchanged = 0;

  // Added paths
  for (const path of proposedPaths) {
    if (!currentSet.has(path)) {
      const node = proposed[path] ?? {};
      const fields = Object.keys(node).map((field) => ({
        field,
        from: null,
        to: node[field] ?? null,
      }));
      added.push({ path, status: "added", fields });
    }
  }

  // Removed paths
  for (const path of currentPaths) {
    if (!proposedSet.has(path)) {
      const node = current[path] ?? {};
      const fields = Object.keys(node).map((field) => ({
        field,
        from: node[field] ?? null,
        to: null,
      }));
      removed.push({ path, status: "removed", fields });
    }
  }

  // Changed paths
  for (const path of currentPaths) {
    if (proposedSet.has(path)) {
      const currentFields = current[path] ?? {};
      const proposedFields = proposed[path] ?? {};
      const allFields = new Set([
        ...Object.keys(currentFields),
        ...Object.keys(proposedFields),
      ]);

      const fields: FieldDiff[] = [];
      for (const field of allFields) {
        const from = currentFields[field] ?? null;
        const to = proposedFields[field] ?? null;
        if (from !== to) {
          fields.push({ field, from, to });
        }
      }

      if (fields.length > 0) {
        changed.push({ path, status: "changed", fields });
      } else {
        unchanged++;
      }
    }
  }

  return { added, removed, changed, unchanged };
}

/** Apply a diff to get the proposed state. Pure function. */
export function applyDiff(current: State, diff: Diff): State {
  const result: Record<string, Record<string, number>> = {};

  // Copy unchanged and current paths that aren't removed
  for (const path of Object.keys(current)) {
    const isRemoved = diff.removed.some((d) => d.path === path);
    if (!isRemoved) {
      const node = current[path] ?? {};
      result[path] = { ...node };
    }
  }

  // Apply changes
  for (const nodeDiff of diff.changed) {
    if (!result[nodeDiff.path]) {
      result[nodeDiff.path] = {};
    }
    const node = result[nodeDiff.path]!;
    for (const field of nodeDiff.fields) {
      if (field.to !== null) {
        node[field.field] = field.to;
      } else {
        delete node[field.field];
      }
    }
  }

  // Apply additions
  for (const nodeDiff of diff.added) {
    result[nodeDiff.path] = {};
    const node = result[nodeDiff.path]!;
    for (const field of nodeDiff.fields) {
      if (field.to !== null) {
        node[field.field] = field.to;
      }
    }
  }

  return result;
}

/** Summary of a diff for display. */
export function diffSummary(diff: Diff): string {
  const parts: string[] = [];
  if (diff.added.length > 0) parts.push(`+${diff.added.length} nodes`);
  if (diff.removed.length > 0) parts.push(`-${diff.removed.length} nodes`);
  if (diff.changed.length > 0) parts.push(`~${diff.changed.length} nodes`);
  if (diff.unchanged > 0) parts.push(`${diff.unchanged} unchanged`);
  return parts.join(" · ") || "no changes";
}
