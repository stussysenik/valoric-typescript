//! CE-1: a typed, human-editable text form of the canonical `App`. One
//! document, two verbs — editing this text and editing the canvas are the same
//! mutation once it is parsed to `App` and dispatched through the shared command
//! seam. The grammar is a closed, documented syntax (NOT the flat `State` path
//! grammar). `print`→`parse` is identity over the canonical subset; a malformed
//! line returns a refusal `{rule:'editor_parse', path:<line>}`, never a crash.
//!
//! Line-ownership model (the thing that makes error lines correct): every
//! header line is consumed by exactly one `p.i++`, and the consumer records
//! `p.declLine = i` BEFORE incrementing. `parseNode` reports every error against
//! `p.declLine`, so a refusal always names the line that declared the node.

import type { App, Cell, ChildEntry, Dir, SpaceRank, Cols, ActionData, EdgeData, Node } from './toApp.ts';

export interface TextRefusal {
  readonly rule: 'editor_parse';
  /** 1-based line number of the offending line. */
  readonly path: string;
  readonly message: string;
}

function isTextRefusal(x: unknown): x is TextRefusal {
  return typeof x === 'object' && x !== null && (x as TextRefusal).rule === 'editor_parse';
}

/** Internal signal: thrown during descent, caught by `parse` to return a
 * refusal (the public API never throws on malformed input). */
class ParseError extends Error {
  readonly refusal: TextRefusal;
  constructor(refusal: TextRefusal) {
    super(refusal.message);
    this.refusal = refusal;
  }
}

const DIR: Record<string, Dir> = { h: 'h', v: 'v' };
const GAP_ORDER = ['micro', 'inline', 'within', 'groupPad', 'between', 'sections', 'page'] as const;
const GAP_INDEX: Record<string, SpaceRank> = Object.fromEntries(GAP_ORDER.map((g, i) => [String(i), g]));
const COLS = new Set([2, 3, 4, 6]);
const ACT: Record<string, ActionData['tag']> = { set: 'set', toggle: 'toggle', incr: 'incr' };

interface Parser { lines: string[]; i: number; declLine: number; }

function bail(p: Parser, message: string): never {
  throw new ParseError({ rule: 'editor_parse', path: String(p.declLine + 1), message });
}

/** A required positional arg. With `noUncheckedIndexedAccess`, a destructured
 * array element is `string | undefined`; this asserts presence and bails with a
 * clear message at the current declaration line. */
function req(p: Parser, args: string[], i: number, what: string): string {
  const v = args[i];
  if (v === undefined) bail(p, `${what} missing`);
  return v;
}

function intField(p: Parser, name: string, s: string): number {
  const n = Number(s);
  if (!Number.isInteger(n)) bail(p, `${name} must be an integer, got "${s}"`);
  return n;
}

/** Split top-level commas, respecting quoted strings and nested parens. */
function splitArgs(s: string): string[] {
  const out: string[] = [];
  let cur = '';
  let q = '';
  let depth = 0;
  for (const ch of s) {
    if (q) { if (ch === q) q = ''; cur += ch; }
    else if (ch === '"' || ch === "'") { q = ch; cur += ch; }
    else if (ch === '(') { depth++; cur += ch; }
    else if (ch === ')') { depth--; cur += ch; }
    else if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; }
    else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseString(s: string): string {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) return t.slice(1, -1);
  return t;
}

function parseAct(p: Parser, s: string): ActionData {
  const m = s.match(/^(\w+)\(([^)]*)\)$/);
  if (!m) bail(p, `invalid act "${s}"`);
  const tag = ACT[m[1]!];
  if (!tag) bail(p, `unknown act "${m[1]}"`);
  const args = splitArgs(m[2]!);
  if (tag === 'set') {
    const to = intField(p, 'to', req(p, args, 1, 'to'));
    return { tag, cell: req(p, args, 0, 'cell'), to };
  }
  return { tag, cell: req(p, args, 0, 'cell') } as ActionData;
}

/** Parse a node's declaration (its header line already consumed into p.declLine)
 * and all descendants; returns the Node. Does NOT advance p.i itself.
 * `id` is minted by the caller from the parent's id + this child's position
 * (root = `root`, kid n of parent P = `P/n`). Node ids ARE hierarchical paths:
 * `toApp`, `renderState`, and the bridge discover children via the `${path}/`
 * prefix, so ids must mirror the tree, not the source line. */
function parseNode(p: Parser, decl: string, parentIndent: number, id: string): Node {
  const m = decl.match(/^(\w+)\((.*)\)$/s);
  if (!m) bail(p, `invalid node declaration "${decl}"`);
  const tag = m[1]!;
  const args = m[2]!;
  const kids = collectKids(p, parentIndent, id);
  let k: ChildEntry['k'];
  const a = splitArgs(args);
  switch (tag) {
    case 'stack': {
      const dir = req(p, a, 0, 'dir');
      const gapName = req(p, a, 1, 'gap');
      if (!DIR[dir]) bail(p, `invalid dir "${dir}"`);
      if (!GAP_INDEX[gapName]) bail(p, `invalid gap "${gapName}"`);
      k = { tag: 'NStack', dir: DIR[dir], gap: GAP_INDEX[gapName], kids }; break;
    }
    case 'text': { k = { tag: 'NText', content: parseString(req(p, a, 0, 'content')) }; break; }
    case 'button': {
      const label = parseString(req(p, a, 0, 'label'));
      const actStr = req(p, a, 1, 'act');
      k = { tag: 'NButton', label, act: parseAct(p, actStr) }; break;
    }
    case 'input': {
      const cellId = req(p, a, 0, 'cell');
      const ph = parseString(req(p, a, 1, 'placeholder'));
      k = { tag: 'NInput', cell: cellId, placeholder: ph }; break;
    }
    case 'each': { k = { tag: 'NEach', src: req(p, a, 0, 'src'), kids }; break; }
    case 'img': {
      const src = parseString(req(p, a, 0, 'src'));
      const alt = parseString(req(p, a, 1, 'alt'));
      k = { tag: 'NImg', src, alt }; break;
    }
    case 'grid': {
      const colsStr = req(p, a, 0, 'cols');
      const colsN = Number(colsStr);
      if (!COLS.has(colsN as Cols)) bail(p, `invalid cols "${colsStr}"`);
      const gapName = req(p, a, 1, 'gap');
      if (!GAP_INDEX[gapName]) bail(p, `invalid gap "${gapName}"`);
      k = { tag: 'NGrid', cols: colsN as Cols, gap: GAP_INDEX[gapName], kids }; break;
    }
    case 'screen': { k = { tag: 'NScreen', at: req(p, a, 0, 'at'), kids }; break; }
    default: bail(p, `unknown node kind "${tag}"`);
  }
  return { id, k, style: {}, role: 'none' };
}

/** Consume every line indented under parentIndent as a child node. Each child
 * header is recorded into p.declLine before parseNode sees it. Child n of parent
 * `parentId` gets id `${parentId}/n` so the id mirrors the tree. */
function collectKids(p: Parser, parentIndent: number, parentId: string): ChildEntry[] {
  const kids: ChildEntry[] = [];
  let n = 0;
  while (p.i < p.lines.length) {
    const raw = p.lines[p.i]!;
    const t = raw.trim();
    if (t === '' || t.startsWith('#')) { p.i++; continue; }
    const indent = raw.length - raw.trimStart().length;
    if (indent <= parentIndent) break;
    const decl = t.replace(/^\s*[\w./-]+\s*=\s*/, '');
    p.declLine = p.i;
    p.i++;
    const node = parseNode(p, decl, indent, `${parentId}/${n}`);
    kids.push({ id: node.id, pos: `a${n}`, k: node.k, style: node.style, role: node.role });
    n++;
  }
  return kids;
}

function parseApp(p: Parser): App {
  let v = 0;
  const cells: Cell[] = [];
  const edges: EdgeData[] = [];
  let clock: string | null = null;
  let root: Node | undefined;

  while (p.i < p.lines.length) {
    const raw = p.lines[p.i]!.trimRight();
    const t = raw.trim();
    if (t === '' || t.startsWith('#')) { p.i++; continue; }
    const indent = raw.length - raw.trimStart().length;
    if (indent !== 0) bail(p, 'top-level entries must have no indentation');
    const parts = t.split(/\s+/);
    const head = parts[0]!;
    const rest = parts.slice(1);
    p.declLine = p.i;
    if (head === '@version') v = intField(p, 'version', req(p, rest, 0, 'version'));
    else if (head === '@cell') {
      const id = req(p, rest, 0, 'cell id');
      const ty = req(p, rest, 1, 'cell ty');
      const initStr = req(p, rest, 2, 'cell init');
      if (ty !== 'int' && ty !== 'str' && ty !== 'bool') bail(p, `unknown cell ty "${ty}"`);
      cells.push({ id, ty, init: intField(p, 'init', initStr) } as Cell);
    } else if (head === '@clock') { clock = rest[0] ?? null; }
    else if (head === '@edge') {
      const src = req(p, rest, 0, 'edge src');
      const fn = req(p, rest, 1, 'edge fn');
      const dst = req(p, rest, 2, 'edge dst');
      const slot = req(p, rest, 3, 'edge slot');
      edges.push({ src, fn: fn as EdgeData['fn'], dst, slot: slot as EdgeData['slot'] });
    } else {
      // root = <decl>
      const eqIdx = t.indexOf('=');
      if (eqIdx < 0) bail(p, `unknown declaration "${head}"`);
      const decl = t.slice(eqIdx + 1).trim();
      p.i++;
      root = parseNode(p, decl, indent, 'root');
      continue; // parseNode already consumed the root and all descendants
    }
    p.i++;
  }
  if (!root) bail(p, 'missing root node');
  return { v, cells, edges, clock, root };
}

/** Parse text form → App. Returns a refusal (not a throw) on a malformed line. */
export function parse(text: string): App | TextRefusal {
  try {
    return parseApp({ lines: text.split('\n'), i: 0, declLine: 0 });
  } catch (e) {
    if (e instanceof ParseError) return e.refusal;
    throw e;
  }
}

const gapToIdx = (g: SpaceRank) => GAP_ORDER.indexOf(g);
const actToStr = (a: ActionData) => a.tag === 'set' ? `set(${a.cell}, ${a.to})` : `${a.tag}(${a.cell})`;

function printNode(indent: string, name: string, node: { k: ChildEntry['k'] }, out: string[]): void {
  const k = node.k;
  const gap = (g: SpaceRank) => String(gapToIdx(g));
  let decl = '';
  switch (k.tag) {
    case 'NStack': decl = `stack(${k.dir}, ${gap(k.gap)})`; break;
    case 'NText': decl = `text(${JSON.stringify(k.content)})`; break;
    case 'NButton': decl = `button(${JSON.stringify(k.label)}, ${actToStr(k.act)})`; break;
    case 'NInput': decl = `input(${k.cell}, ${JSON.stringify(k.placeholder)})`; break;
    case 'NEach': decl = `each(${k.src})`; break;
    case 'NImg': decl = `img(${JSON.stringify(k.src)}, ${JSON.stringify(k.alt)})`; break;
    case 'NGrid': decl = `grid(${k.cols}, ${gap(k.gap)})`; break;
    case 'NScreen': decl = `screen(${k.at})`; break;
  }
  out.push(`${indent}${name} = ${decl}`);
  const kidIndent = indent + '  ';
  const kids = 'kids' in k ? (k as unknown as { kids: ChildEntry[] }).kids : [];
  kids.forEach((c, i) => printNode(kidIndent, String(i), c, out));
}

/** App → text form. Deterministic; `parse(print(app))` round-trips. */
export function print(app: App): string {
  const out: string[] = [];
  out.push(`@version ${app.v}`);
  const sortedCells = [...app.cells].toSorted((a, b) => a.id.localeCompare(b.id));
  for (const c of sortedCells) out.push(`@cell ${c.id} ${c.ty} ${c.init}`);
  if (app.clock !== null) out.push(`@clock ${app.clock}`);
  for (const e of app.edges) out.push(`@edge ${e.src} ${e.fn} ${e.dst} ${e.slot}`);
  printNode('', 'root', app.root, out);
  return out.join('\n') + '\n';
}

/** Round-trip helper used by the CE-1 test to prove the text form is faithful. */
export function roundTrip(text: string): App | TextRefusal {
  const app = parse(text);
  if (isTextRefusal(app)) return app;
  return parse(print(app));
}

export function demoText(): string {
  return print(DEMO_APP);
}

const DEMO_APP: App = {
  v: 0,
  cells: [{ id: 'count', ty: 'int', init: 0 }, { id: 'name', ty: 'str', init: 0 }],
  edges: [],
  clock: 'clock',
  root: {
    id: 'root', style: {}, role: 'none',
    k: {
      tag: 'NStack', dir: 'v', gap: 'within',
      kids: [
        { id: 'root/title', pos: 'a0', k: { tag: 'NText', content: 'Hello' }, style: {}, role: 'none' },
        { id: 'root/btn', pos: 'a1', k: { tag: 'NButton', label: '+1', act: { tag: 'incr', cell: 'count' } }, style: {}, role: 'none' },
        { id: 'root/field', pos: 'a2', k: { tag: 'NInput', cell: 'name', placeholder: 'your name' }, style: {}, role: 'none' },
      ],
    },
  },
};
