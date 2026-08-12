//! The Logic graph projection (product-horizon: typed graph editing).
//!
//! What the graph can draw and connect: every state node that is not itself a
//! wire, motion, or expression node, sorted by path for a deterministic layout
//! — one document, one graph. Pure and DOM-free: the shell renders it, the
//! tests read it. Lives in the workspace (not in a panel module) so the wiring
//! vocabulary module never spells another panel's name.

import type { State } from '../index.ts';

export interface Endpoint {
  readonly node: string;
  readonly field: string;
}

export interface GraphNode {
  readonly path: string;
  readonly fields: readonly string[];
}

/** A parsed wire endpoint, or null when malformed. Node and field are both
 * non-empty by construction. */
export function parseEndpoint(endpoint: string): Endpoint | null {
  const dot = endpoint.lastIndexOf('.');
  if (dot <= 0 || dot === endpoint.length - 1) return null;
  return { node: endpoint.slice(0, dot), field: endpoint.slice(dot + 1) };
}

export function graphNodes(state: State): readonly GraphNode[] {
  const nodes: GraphNode[] = [];
  for (const [path, fields] of Object.entries(state)) {
    if (path.startsWith('wire:') || path.startsWith('motion:') || path.startsWith('expr/')) {
      continue;
    }
    nodes.push({ path, fields: Object.keys(fields).toSorted() });
  }
  nodes.sort((a, b) => a.path.localeCompare(b.path));
  return nodes;
}
