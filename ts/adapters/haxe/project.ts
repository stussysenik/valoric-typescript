// The projection that turns the Rust kernel's folded state into the App
// bytes the Haxe face parses (haxe-unification 1.3). The folded state is a
// flat map of `counter:<id>` paths to integer fields; ids derive from path
// segments and values decode through the closed code tables below. The
// output is emitted in the golden key order (`cells`, `edges`, `root`, `v`,
// and each node's own key order) so the pin's golden frame gate applies to
// our bytes unchanged — the byte-identity claim 1.3's node leg proves.

import { RefusalError, type Refusal, type State } from '../../index.ts';

/** Closed code tables — the only values the projection decodes. */
const TY: Readonly<Record<number, string>> = { 1: 'int' };
// Button is 4, not 3: the grammar's clock rule claims kind==3 on any path
// (grammar.rs duplicate_clock), so 3 would refuse at the fold boundary.
const KIND: Readonly<Record<number, string>> = { 2: 'text', 4: 'button' };
const ACT: Readonly<Record<number, string>> = { 1: 'incr' };
const LABEL: Readonly<Record<number, string>> = { 1: '+1' };
const DIR: Readonly<Record<number, string>> = { 1: 'v' };
const GAP: Readonly<Record<number, string>> = { 1: 'within-group' };
const FN: Readonly<Record<number, string>> = { 1: 'show-int' };
const SLOT: Readonly<Record<number, string>> = { 1: 'text' };
/** Position codes are `a` plus one alphabet digit; `a0` is the first slot. */
const POS_DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function refusal(rule: string, path: string): RefusalError {
  return new RefusalError({ rule, path } satisfies Refusal);
}

function code(table: Readonly<Record<number, string>>, n: number, path: string, what: string): string {
  const v = table[n];
  if (v === undefined) throw refusal('projection:unknown_code', `${path} ${what}:${n}`);
  return v;
}

interface Cell { id: string; init: number; ty: string }
interface Kid { id: string; k: string; pos: number; act?: number; label?: number }
interface Edge { dst: number; fn: string; slot: string; src: number }
interface NodeOut { act?: { a: string; cell: string }; content?: string; id: string; k: string; label?: string; pos: string }

/**
 * Projects the folded state of the counter document into its App bytes.
 * Node roles come from the fields a path carries: `ty` is a cell, `dst` an
 * edge, `kids` the root stack, and a `kind`+`pos` node is a kid — `act` on
 * a kid makes it a button, otherwise it is a text node whose content is
 * `String(value)` of the cell its incoming edge references. Edge endpoints
 * index the built cells and kids; an index that escapes them is a named
 * refusal (`projection:missing_node`), as is a root whose `kids` count does
 * not match its children (`projection:kids_mismatch`).
 */
export function projectCounter(state: State): string {
  const cells: Cell[] = [];
  const kids: Kid[] = [];
  const edges: Edge[] = [];
  let col: { dir: string; gap: string; id: string; kids: number } | null = null;

  for (const [path, fields] of Object.entries(state)) {
    const id = path.slice(path.indexOf(':') + 1);
    if (id === '') throw refusal('projection:missing_node', path);
    if ('ty' in fields) {
      cells.push({ id, init: fields.init ?? 0, ty: code(TY, fields.ty ?? 0, path, 'ty') });
    } else if ('dst' in fields) {
      edges.push({
        dst: fields.dst ?? 0,
        fn: code(FN, fields.fn ?? 0, path, 'fn'),
        slot: code(SLOT, fields.slot ?? 0, path, 'slot'),
        src: fields.src ?? 0,
      });
    } else if ('kids' in fields) {
      col = {
        dir: code(DIR, fields.dir ?? 0, path, 'dir'),
        gap: code(GAP, fields.gap ?? 0, path, 'gap'),
        id,
        kids: fields.kids ?? 0,
      };
    } else {
      const kid: Kid = { id, k: code(KIND, fields.kind ?? 0, path, 'kind'), pos: fields.pos ?? 0 };
      if ('act' in fields) {
        kid.act = fields.act ?? 0;
        kid.label = fields.label ?? 0;
      }
      kids.push(kid);
    }
  }

  // Deterministic order: cells by id, kids by their position code.
  cells.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  kids.sort((a, b) => a.pos - b.pos);

  // A button's action binds the document's first cell (the counter has one).
  const firstCell = cells[0]?.id;
  const kidsOut: NodeOut[] = kids.map((kid) => {
    const pos = POS_DIGITS[kid.pos];
    if (pos === undefined) throw refusal('projection:unknown_code', `counter:${kid.id} pos:${kid.pos}`);
    if (kid.act !== undefined) {
      if (firstCell === undefined) throw refusal('projection:missing_node', `counter:${kid.id}`);
      return {
        act: { a: code(ACT, kid.act, `counter:${kid.id}`, 'act'), cell: firstCell },
        id: kid.id,
        k: kid.k,
        label: code(LABEL, kid.label ?? 0, `counter:${kid.id}`, 'label'),
        pos: `a${pos}`,
      };
    }
    // A text node's content is the value of the cell its edge references.
    const edge = edges.find((e) => e.dst === kids.indexOf(kid));
    const cell = edge === undefined ? undefined : cells[edge.src];
    if (cell === undefined) throw refusal('projection:missing_node', `counter:${kid.id}`);
    return {
      content: String(state[`counter:${cell.id}`]?.value ?? 0),
      id: kid.id,
      k: kid.k,
      pos: `a${pos}`,
    };
  });

  const edgeOut = edges.map((e) => {
    const dst = kidsOut[e.dst]?.id;
    const src = cells[e.src]?.id;
    if (dst === undefined || src === undefined) throw refusal('projection:missing_node', 'counter:edge');
    return { dst, fn: e.fn, slot: e.slot, src };
  });

  if (col === null) throw refusal('projection:missing_node', 'root');
  if (col.kids !== kidsOut.length) throw refusal('projection:kids_mismatch', 'counter:col');

  return JSON.stringify({
    cells,
    edges: edgeOut,
    root: { dir: col.dir, gap: col.gap, id: col.id, k: 'stack', kids: kidsOut },
    v: 0,
  });
}
