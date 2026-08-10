// The projection that turns the Rust kernel's folded state into the App
// bytes the Haxe face parses (haxe-unification 1.3). The folded state is a
// flat map of `counter:<id>` paths to integer fields; ids derive from path
// segments and values decode through the closed code tables below. The
// output is emitted in the golden key order (`cells`, `edges`, `root`, `v`,
// and each node's own key order) so the pin's golden frame gate applies to
// our bytes unchanged — the byte-identity claim 1.3's node leg proves.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { RefusalError, type Refusal, type State } from '../../index.ts';
import type { ActionData, App, Cell, ChildEntry, Node, NodeKind } from '../../ir/toApp.ts';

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

interface CounterCell { id: string; init: number; ty: string }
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
  const cells: CounterCell[] = [];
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

// --- TS App → canonical Haxe JSON --------------------------------------
// The two IRs meet here: the TS `App` tree (toApp.ts) carries internal code
// spellings (camelCase fn names, `N`-prefixed kinds, numeric cols, a `style`
// map of x/y/w/h) that are NOT the canonical Haxe wire form. Every divergence
// the Haxe `Parse` would refuse is translated below, so the bytes we hand the
// Haxe workbench parse on the first try. The map is the contract — Ir.hx is
// the source of truth for the right-hand spellings.

/** Internal gap/rank token → canonical wire rank (Ir.rankName). */
const RANK_WIRE: Readonly<Record<string, string>> = {
  micro: 'micro',
  inline: 'inline',
  within: 'within-group',
  groupPad: 'group-pad',
  between: 'between-groups',
  sections: 'between-sections',
  page: 'page',
};
/** Internal act tag → canonical wire act (Ir.actName). Identical spellings. */
const ACT_WIRE: Readonly<Record<string, string>> = {
  set: 'set',
  toggle: 'toggle',
  incr: 'incr',
  append: 'append',
  drop: 'drop',
  patch: 'patch',
  move: 'move',
};

/** Internal `N`-kind tag → canonical wire kind (Ir.kindName). */
function wireKind(tag: string): string {
  if (!tag.startsWith('N')) throw refusal('projection:unknown_code', `kind:${tag}`);
  return tag.slice(1).toLowerCase();
}

function wireRank(rank: string): string {
  const w = RANK_WIRE[rank];
  if (w === undefined) throw refusal('projection:unknown_code', `rank:${rank}`);
  return w;
}

/** The canonical id charset Parse admits (Parse.hx ~1312): starts a-z,
 *  then a-z/0-9/-, 1..64 chars. TS ids are slash-paths (`root/title`) and
 *  must be encoded to it before emission. */
const ID_CHARSET = /^[a-z][a-z0-9-]{0,63}$/;

/** Encode a TS id into the canonical charset (`/`->`-`, lowercased), validating
 *  the result. A named refusal (`projection:id_charset`) names any id the
 *  running surface produced that has no canonical spelling — never coerced. */
function encodeId(raw: string): string {
  const enc = raw.replace(/\//g, '-').toLowerCase();
  if (!ID_CHARSET.test(enc)) throw refusal('projection:id_charset', raw);
  return enc;
}

/** The canonical child entries for a container kind, else empty (leaf kinds). */
function kidsOf(k: NodeKind): readonly ChildEntry[] {
  if (k.tag === 'NStack' || k.tag === 'NGrid' || k.tag === 'NScreen' || k.tag === 'NEach') return k.kids;
  return [];
}

/** Serialize a TS App to the canonical Haxe JSON the workbench parses. */
function serializeApp(app: App): string {
  // TS edges wire cell->cell; the canonical edge wires cell->node. The TS model
  // carries no node target, so an edge cannot be faithfully projected — refuse
  // rather than emit a target Parse's graph() gate would reject.
  if (app.edges.length > 0) {
    throw refusal('projection:edge_target', `${app.edges[0]!.src}->${app.edges[0]!.dst}`);
  }

  // Cell id -> canonical id, in its own namespace (Haxe resolves edge src
  // against the cell table). Built first so node serialization can rewrite the
  // cell references (act.cell, input.cell, each.src, screen.at) through it.
  const cellEnc = new Map<string, string>();
  const cellSeen = new Set<string>();
  for (const c of app.cells) {
    // Parse gate-2 requires init to match ty, but TS init is always numeric —
    // only int cells serialize faithfully. Name the rest instead of emitting
    // bytes the Haxe boundary would refuse.
    if (c.ty !== 'int') throw refusal('projection:cell_type', c.id);
    const enc = encodeId(c.id);
    if (cellSeen.has(enc)) throw refusal('projection:id_collision', c.id);
    cellSeen.add(enc);
    cellEnc.set(c.id, enc);
  }

  // Node id -> canonical id, separate namespace (edge dst resolves against it).
  const nodeEnc = new Map<string, string>();
  const nodeSeen = new Set<string>();
  const walkNodes = (node: Node) => {
    const enc = encodeId(node.id);
    if (nodeSeen.has(enc)) throw refusal('projection:id_collision', node.id);
    nodeSeen.add(enc);
    nodeEnc.set(node.id, enc);
    for (const kid of kidsOf(node.k)) walkNodes(kid);
  };
  walkNodes(app.root);

  const encCell = (raw: string): string => {
    const e = cellEnc.get(raw);
    if (e === undefined) throw refusal('projection:missing_node', raw);
    return e;
  };

  function wireCell(c: Cell): Record<string, unknown> {
    return { id: cellEnc.get(c.id)!, ty: c.ty, init: c.init };
  }

  function wireAct(a: ActionData): Record<string, unknown> {
    const out: Record<string, unknown> = { a: ACT_WIRE[a.tag], cell: encCell(a.cell) };
    if (a.tag === 'set') out.to = a.to;
    return out;
  }

  // A node body, without the enclosing `pos` (root) or with it (child). Style
  // is dropped — TS geometry keys (x/y/w/h) are disjoint from Haxe Style tokens
  // and Parse.style() refuses both `{}` and any unknown key. Role is omitted
  // when `none` (Parse.roleOf refuses the literal "none"). Kids always carry
  // `pos`; the root never does. All ids and cell refs are rewritten through the
  // encoding maps so the bytes match the canonical charset exactly.
  function wireNode(node: Node, pos: string | null): Record<string, unknown> {
    const id = nodeEnc.get(node.id)!;
    const k = node.k;
    const out: Record<string, unknown> = { id };
    if (pos !== null) out.pos = pos;
    out.k = wireKind(k.tag);
    if (node.role !== 'none') out.role = node.role;
    switch (k.tag) {
      case 'NStack':
        out.dir = k.dir;
        out.gap = wireRank(k.gap);
        out.kids = k.kids.map((c) => wireNode(c, c.pos));
        break;
      case 'NText':
        out.content = k.content;
        break;
      case 'NButton':
        out.label = k.label;
        out.act = wireAct(k.act);
        break;
      case 'NInput':
        out.cell = encCell(k.cell);
        out.placeholder = k.placeholder;
        break;
      case 'NEach':
        out.src = encCell(k.src);
        out.kids = k.kids.map((c) => wireNode(c, c.pos));
        break;
      case 'NImg':
        out.src = k.src;
        out.alt = k.alt;
        break;
      case 'NGrid':
        out.cols = String(k.cols);
        out.gap = wireRank(k.gap);
        out.kids = k.kids.map((c) => wireNode(c, c.pos));
        break;
      case 'NScreen':
        out.at = encCell(k.at);
        out.kids = k.kids.map((c) => wireNode(c, c.pos));
        break;
      default:
        throw refusal('projection:unknown_code', `kind:${(k as { tag: string }).tag}`);
    }
    return out;
  }

  const root = wireNode(app.root, null);
  const out: Record<string, unknown> = {
    cells: app.cells.map(wireCell),
    edges: [],
    root,
    v: app.v,
  };
  if (app.clock !== null) out.clock = app.clock;
  return JSON.stringify(out);
}

/** The sibling/valoric classpaths and the Haxe binary the runner needs. */
function haxeRoot(): string {
  // project.ts sits at ts/adapters/haxe/; the sibling workbench is two levels up
  // from the repo root, then into sibling/valoric.
  const here = dirname(fileURLToPath(import.meta.url));
  return resolve(here, '../../../sibling/valoric');
}

/**
 * IR-5: project an `App` through the canonical Haxe `Emit`. Serializes the App
 * to canonical JSON, shells out to the headless `ProjectApp.hx` runner
 * (haxe --interp, frame Html / skin Inline / ship Static — no browser, no
 * canvas), and returns the projected `Array<Unit>`. A Haxe refusal (the face
 * rejected the App's shape) surfaces as a `RefusalError` with rule
 * `projection:haxe_refusal` so the caller can distinguish "TS serialized fine,
 * Haxe refused" from a shell failure.
 */
export function projectApp(app: App): Array<{ path: string; body: string }> {
  const root = haxeRoot();
  const shared = resolve(root, '..', '..', 'tests', 'haxe', '_project_app_shared.json');
  const json = serializeApp(app);
  mkdirSync(dirname(shared), { recursive: true });
  writeFileSync(shared, json, 'utf8');

  const runner = resolve(root, '..', '..', 'tests', 'haxe', 'ProjectApp.hx');
  let raw: string;
  try {
    raw = execFileSync(
      'haxe',
      [
        '--resource', `${shared}@shared`,
        '-cp', root,
        '-cp', resolve(runner, '..'),
        '--main', 'ProjectApp',
        '--interp',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    );
  } catch (e) {
    const err = e as NodeJS.ErrnoException & { stderr?: Buffer | string; status?: number };
    const stderr = typeof err.stderr === 'string' ? err.stderr : err.stderr?.toString('utf8') ?? '';
    if (err.status === 1 && stderr.includes('refusal:')) {
      throw refusal('projection:haxe_refusal', stderr.trim());
    }
    throw refusal('projection:haxe_failure', stderr.trim() || String(e));
  }

  return JSON.parse(raw) as Array<{ path: string; body: string }>;
}
