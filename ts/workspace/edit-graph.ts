//! ts/workspace/edit-graph.ts — the Logic graph editor (edit wave lane 5,
//! openspec/changes/edit/specs/edit-graph). The graph is an editor: a palette
//! drop adds a node as ONE insert op naming its path and rounded position; a
//! wire drawn pin-to-pin journals one `wire:` op through the single
//! `parseEndpoint` parser (ts/workspace/graph.ts) — the renderer and the
//! editor share one endpoint grammar, nothing holds a parallel graph. Every
//! refusal fires by name before any append.

import type { Op, State } from '../index.ts';
import { parseEndpoint } from './graph.ts';
import { createWirePath } from '../wiring/index.ts';

export const GRAPH_REFUSALS = {
  malformedEndpoint: 'edit_graph_malformed_endpoint',
  selfWire: 'edit_graph_self_wire',
  noWireSlot: 'edit_graph_no_wire_slot',
} as const;

export interface GraphRefusal {
  readonly rule: string;
  readonly path: string;
}

/** Add-a-node from the palette: ONE insert op naming the node's next path
 * (the shell's box-N convention, one index source) and its initial position —
 * integers, rounded at the boundary. */
export function addNodeOp(state: State, x: number, y: number, w = 120, h = 80): Op {
  const path = nextNodePath(state);
  return {
    id: '',
    name: 'edit:add-node',
    fwd: { [path]: { x: Math.round(x), y: Math.round(y), w, h } },
    inv: { [path]: { x: null, y: null, w: null, h: null } },
    from: 0,
    to: 0,
  };
}

/** The next free node path — the same box-N index source the shell's
 * insertBox uses, so the palette and the pointer verb never collide. */
export function nextNodePath(state: State): string {
  let max = 0;
  for (const path of Object.keys(state)) {
    const match = /^box-(\d+)$/.exec(path);
    if (match?.[1] !== undefined) {
      const num = parseInt(match[1], 10);
      if (num > max) max = num;
    }
  }
  return `box-${max + 1}`;
}

export type WireResult =
  | { readonly kind: 'refusal'; readonly refusal: GraphRefusal }
  | { readonly kind: 'op'; readonly op: Op };

/** Wire drawing, pin-to-pin: ONE `wire:` op. Both endpoints parse through the
 * single `parseEndpoint` parser; a pin that does not parse
 * (`edit_graph_malformed_endpoint`), a self-wire (`edit_graph_self_wire`), or
 * a wire to a non-wire-capable node — an expression/motion/wire node or a
 * field the node does not carry (`edit_graph_no_wire_slot`) — refuses by name
 * before any append. */
export function wireOp(state: State, from: string, to: string): WireResult {
  const fromPin = parseEndpoint(from);
  const toPin = parseEndpoint(to);
  if (fromPin === null || toPin === null) {
    return { kind: 'refusal', refusal: { rule: GRAPH_REFUSALS.malformedEndpoint, path: '' } };
  }
  if (from === to) {
    return { kind: 'refusal', refusal: { rule: GRAPH_REFUSALS.selfWire, path: from } };
  }
  for (const pin of [fromPin, toPin]) {
    const { node, field } = pin;
    const special = node.startsWith('wire:') || node.startsWith('motion:') || node.startsWith('expr/');
    if (special || state[node]?.[field] === undefined) {
      return { kind: 'refusal', refusal: { rule: GRAPH_REFUSALS.noWireSlot, path: `${node}.${field}` } };
    }
  }
  const path = createWirePath(from, to);
  return {
    kind: 'op',
    op: {
      id: '',
      name: 'connect',
      fwd: { [path]: { active: 1 } },
      inv: { [path]: { active: null } },
      from: 0,
      to: 0,
    },
  };
}
