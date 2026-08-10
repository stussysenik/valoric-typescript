//! The State → App converter (ir-optimization IR-1/IR-2/IR-4). The running IR is a
//! flat `State = Record<string, Record<string, number>>>`; the canonical IR is the
//! typed `App` tree `kernel.ir.Ir.App`. This function is the bridge the two IRs
//! lacked (SYSTEM-RULES SR-2.3): pure, deterministic, and refused (never coerced)
//! when a State path has no canonical representation.
//!
//! State encoding the converter understands (the contract the fixtures and the
//! `renderState` test helper both honor):
//!   - Node records: bare paths (no recognized prefix) carrying `tag`/`kind`/style
//!     fields. Children are the paths one segment deeper with no further `/`
//!     (the same path-hierarchy rule the emitters use).
//!   - NodeKind: the node's `kind` integer selects the variant
//!     (0=NStack 1=NText 2=NButton 3=NInput 4=NEach 5=NImg 6=NGrid 7=NScreen).
//!     Unknown integer → refusal `projection_unknown_kind` (IR-2). When `kind` is
//!     absent the variant is inferred from structure (content → NText, children →
//!     NStack).
//!   - NText/NButton label/NImg src/alt/NInput placeholder: stringy payloads live
//!     in `content:<path>/<pct-encoded>` sub-paths (the existing content: convention).
//!   - Cells: `cell:<id>` paths with {ty, init}; ty code 1=int. Also any bare path
//!     carrying a `ty` field. Sorted by id; a numeric `cell`/`src`/`at`/`act_cell`
//!     field on a node is an index into that sorted array.
//!   - Edges: `wire:<from>-><to>` with active=1, or any path carrying a `dst` field
//!     (projectCounter style). src/dst are cell indices; fn/slot are code integers.
//!   - Clock: `expr/clock` → the cell it reads (synthetic id "clock" if unnamed).
//!   - `meta/`, `motion:`, `layout:`, non-clock `expr/` paths are render-time, not
//!     document structure, and are skipped (not refused) so the converter stays
//!     total over the model loop's output (IR-6).

import { RefusalError, type State } from '../index.ts';

const KIND_CODES = ['NStack', 'NText', 'NButton', 'NInput', 'NEach', 'NImg', 'NGrid', 'NScreen'] as const;
const TY_CODES: Readonly<Record<number, Ty>> = { 1: 'int', 2: 'str', 3: 'bool' };
const FN_CODES: Readonly<Record<number, FnName>> = {
  0: 'id', 1: 'upper', 2: 'showInt', 3: 'showBool', 4: 'readInt', 5: 'count',
};
const SLOT_CODES: Readonly<Record<number, SlotName>> = { 0: 'text', 1: 'label' };
const DIR_CODES: Readonly<Record<number, string>> = { 0: 'h', 1: 'v' };
const GAP_CODES: Readonly<Record<number, string>> = {
  0: 'micro', 1: 'inline', 2: 'within', 3: 'groupPad', 4: 'between', 5: 'sections', 6: 'page',
};
const COLS_CODES: Readonly<Record<number, number>> = { 0: 2, 1: 3, 2: 4, 3: 6 };
const ACT_CODES: Readonly<Record<number, string>> = {
  0: 'set', 1: 'toggle', 2: 'incr', 3: 'append', 4: 'drop', 5: 'patch', 6: 'move',
};
const STYLE_KEYS = ['x', 'y', 'w', 'h', 'left', 'top', 'width', 'height'] as const;
const POS_DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

type KindName = (typeof KIND_CODES)[number];

export type Ty = 'int' | 'str' | 'bool';
export type Dir = 'h' | 'v';
export type SpaceRank = 'micro' | 'inline' | 'within' | 'groupPad' | 'between' | 'sections' | 'page';
export type Cols = 2 | 3 | 4 | 6;
export type Role = 'head' | 'sub' | 'body' | 'note' | 'nav' | 'item' | 'media' | 'val' | 'none';
export type FnName = 'id' | 'upper' | 'showInt' | 'showBool' | 'readInt' | 'count';
export type SlotName = 'text' | 'label';

export interface Cell {
  readonly id: string;
  readonly ty: Ty;
  readonly init: number;
}

export type ActionData =
  | { readonly tag: 'set'; readonly cell: string; readonly to: number }
  | { readonly tag: 'toggle'; readonly cell: string }
  | { readonly tag: 'incr'; readonly cell: string };

export interface ChildEntry {
  readonly id: string;
  readonly pos: string;
  readonly k: NodeKind;
  readonly style: Style;
  readonly role: Role;
}

export type NodeKind =
  | { readonly tag: 'NStack'; readonly dir: Dir; readonly gap: SpaceRank; readonly kids: readonly ChildEntry[] }
  | { readonly tag: 'NText'; readonly content: string }
  | { readonly tag: 'NButton'; readonly label: string; readonly act: ActionData }
  | { readonly tag: 'NInput'; readonly cell: string; readonly placeholder: string }
  | { readonly tag: 'NEach'; readonly src: string; readonly kids: readonly ChildEntry[] }
  | { readonly tag: 'NImg'; readonly src: string; readonly alt: string }
  | { readonly tag: 'NGrid'; readonly cols: Cols; readonly gap: SpaceRank; readonly kids: readonly ChildEntry[] }
  | { readonly tag: 'NScreen'; readonly at: string; readonly kids: readonly ChildEntry[] };

export interface Node {
  readonly id: string;
  readonly k: NodeKind;
  readonly style: Style;
  readonly role: Role;
}

export interface EdgeData {
  readonly src: string;
  readonly fn: FnName;
  readonly dst: string;
  readonly slot: SlotName;
}

export interface Style {
  readonly x?: number;
  readonly y?: number;
  readonly w?: number;
  readonly h?: number;
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface App {
  readonly v: number;
  readonly cells: readonly Cell[];
  readonly edges: readonly EdgeData[];
  readonly root: Node;
  readonly clock: string | null;
}

function refusal(rule: string, path: string): RefusalError {
  return new RefusalError({ rule, path });
}

function code(table: Readonly<Record<number, string>>, n: number, path: string, what: string): string {
  const v = table[n];
  if (v === undefined) throw refusal('projection:unknown_code', `${path} ${what}:${n}`);
  return v;
}

function decodeContent(p: string, slash: number): string | null {
  try {
    return decodeURIComponent(p.slice(slash + 1));
  } catch {
    return null;
  }
}

function styleOf(fields: Readonly<Record<string, number>>): Style {
  const s: Record<string, number> = {};
  for (const key of STYLE_KEYS) {
    const v = fields[key];
    if (typeof v === 'number') s[key] = v;
  }
  return s as unknown as Style;
}

function isNode(fields: Readonly<Record<string, number>>): boolean {
  return (
    typeof fields['tag'] === 'number' ||
    typeof fields['kind'] === 'number' ||
    STYLE_KEYS.some((key) => typeof fields[key] === 'number')
  );
}

/** Paths one segment deeper than `path` with no further `/`. */
function childrenOf(paths: readonly string[], path: string): string[] {
  const prefix = `${path}/`;
  return paths
    .filter((c) => c.startsWith(prefix) && !c.slice(prefix.length).includes('/'))
    .toSorted((a, b) => a.localeCompare(b));
}

function posOf(index: number): string {
  const d = POS_DIGITS[index];
  if (d === undefined) throw refusal('projection:unknown_code', `child pos:${index}`);
  return `a${d}`;
}

/** The string content stored at a `content:<path>/<encoded>` sub-path, if any. */
function contentAt(content: ReadonlyMap<string, string>, path: string): string | null {
  return content.get(path) ?? null;
}

/** A path prefix that names a record, not a bare node. */
const isSpecialPrefix = (p: string) =>
  p.startsWith('cell:') || p.startsWith('content:') || p.startsWith('wire:') ||
  p.startsWith('motion:') || p.startsWith('layout:') || p.startsWith('expr/') ||
  p.startsWith('meta/') || p === 'meta' || p.includes('/meta/');

/**
 * Pure, deterministic State → App. Returns a `RefusalError` (not a thrown
 * exception) when the State encodes a kind outside the canonical set or a code
 * outside its table — the caller decides whether to throw.
 */
export function toApp(state: State): App | RefusalError {
  const paths = Object.keys(state).toSorted();

  // 1. Cells: `cell:<id>` or any path carrying a `ty` field.
  const cells: Cell[] = [];
  for (const p of paths) {
    const fields = state[p]!;
    if (!('ty' in fields)) continue;
    const id = p.startsWith('cell:') ? p.slice(5) : p;
    if (id === '') return refusal('projection:missing_node', p);
    const ty = TY_CODES[fields['ty'] ?? -1];
    if (ty === undefined) return refusal('projection:unknown_code', `${p} ty:${fields['ty']}`);
    cells.push({ id, ty, init: typeof fields['init'] === 'number' ? fields['init'] : 0 });
  }
  cells.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const cellId = (index: number): string => {
    const c = cells[index];
    return c?.id ?? `cell#${index}`;
  };

  // 2. String content: `content:<path>/<pct-encoded>`.
  const content = new Map<string, string>();
  for (const p of paths) {
    if (!p.startsWith('content:')) continue;
    const slash = p.lastIndexOf('/');
    if (slash <= 8) continue;
    const text = decodeContent(p, slash);
    if (text !== null) content.set(p.slice(8, slash), text);
  }

  // 3. Edges: `wire:<from>-><to>` (active) or any path with a `dst` field.
  const edges: EdgeData[] = [];
  for (const p of paths) {
    const fields = state[p]!;
    if ('dst' in fields) {
      const fn = FN_CODES[fields['fn'] ?? 2] ?? ('showInt' as FnName);
      const slot = SLOT_CODES[fields['slot'] ?? 0] ?? ('text' as SlotName);
      edges.push({ src: cellId(fields['src'] ?? 0), fn, dst: cellId(fields['dst']), slot });
      continue;
    }
    if (!p.startsWith('wire:')) continue;
    if (fields['active'] !== 1) continue;
    const body = p.slice(5);
    const parts = body.split('->');
    if (parts.length < 2) return refusal('projection:malformed_path', p);
    edges.push({ src: parts[0]!, fn: 'showInt', dst: parts[1]!, slot: 'text' });
  }

  // 4. Clock: `expr/clock`.
  let clock: string | null = null;
  for (const p of paths) {
    if (p === 'expr/clock' || p.endsWith('/expr/clock')) {
      clock = 'clock';
      break;
    }
  }

  // 5. Node records: bare paths that are nodes (skip special prefixes).
  const nodePaths = paths.filter((p) => !isSpecialPrefix(p) && isNode(state[p]!));

  // 6. Build the node tree. The whole phase is wrapped so any thrown
  // RefusalError (from `code()` or an unknown kind) is returned, not raised —
  // `toApp` refuses, it does not throw.
  try {
  const isNodePath = new Set(nodePaths);
  const topLevel = nodePaths.filter((p) => {
    const segs = p.split('/').filter(Boolean);
    for (let i = 1; i < segs.length; i++) {
      const ancestor = segs.slice(0, i).join('/');
      if (isNodePath.has(ancestor)) return false;
    }
    return true;
  });

  const build = (path: string, fields: Readonly<Record<string, number>>): Node | RefusalError => {
    const kids = childrenOf(nodePaths, path);
    const style = styleOf(fields);
    const text = contentAt(content, path);

    let kindName: KindName;
    // `kind` is the canonical IR field; `tag` is the runtime fold's alias (the
    // WASM fold and the importer both emit `tag`). Decode in strict precedence:
    // `kind` first (authoritative when present), then content-inference, then the
    // `act` button signal, then `tag` as a last resort, then NStack. Tag CANNOT
    // precede content-inference: a text leaf imports as a div (tag 0) whose text
    // rides a separate `content:` path, and the emitter only emits text inline
    // from an NText — so `tag: 0` + content must still collapse to NText or the
    // text is dropped (svelte/vue text-leaf regression). Tag only fires when no
    // other signal does, which is exactly the rung-06 leaf (tag 1, no content).
    if (typeof fields['kind'] === 'number') {
      const name = KIND_CODES[fields['kind']];
      if (name === undefined) return refusal('projection_unknown_kind', path);
      kindName = name;
    } else if (text !== null && kids.length === 0) {
      kindName = 'NText';
    } else if (fields['act'] !== undefined) {
      kindName = 'NButton';
    } else if (typeof fields['tag'] === 'number') {
      const name = KIND_CODES[fields['tag']];
      if (name === undefined) return refusal('projection_unknown_kind', path);
      kindName = name;
    } else {
      kindName = 'NStack';
    }

    const childEntries = (kids.length === 0 ? [] : kids).map((child, i) => {
      const cfields = state[child]!;
      const built = build(child, cfields);
      if (built instanceof RefusalError) throw built;
      return {
        id: child,
        pos: posOf(i),
        k: built.k,
        style: built.style,
        role: 'none' as Role,
      } satisfies ChildEntry;
    });

    const base = { id: path, style, role: 'none' as Role };
    let k: NodeKind;
    switch (kindName) {
      case 'NStack':
        k = {
          tag: 'NStack',
          dir: code(DIR_CODES, fields['dir'] ?? 0, path, 'dir') as Dir,
          gap: code(GAP_CODES, fields['gap'] ?? 2, path, 'gap') as SpaceRank,
          kids: childEntries,
        };
        break;
      case 'NText':
        k = { tag: 'NText', content: text ?? '' };
        break;
      case 'NButton': {
        // Default to 0 ('set') like every other code field (dir/gap/cols/cell all
        // default to a valid value). The importer writes `tag: 2` for a button
        // but no `act`, so an absent action must not refuse — it becomes a plain
        // set-button. An explicit out-of-range act (e.g. 7) still refuses below.
        const actCode = ACT_CODES[fields['act'] ?? 0];
        if (actCode === undefined) return refusal('projection:unknown_code', `${path} act:${fields['act']}`);
        const cellRef = cellId(fields['act_cell'] ?? 0);
        const act: ActionData =
          actCode === 'incr' ? { tag: 'incr', cell: cellRef }
          : actCode === 'toggle' ? { tag: 'toggle', cell: cellRef }
          : { tag: 'set', cell: cellRef, to: fields['to'] ?? 0 };
        k = { tag: 'NButton', label: text ?? '', act };
        break;
      }
      case 'NInput':
        k = { tag: 'NInput', cell: cellId(fields['cell'] ?? 0), placeholder: text ?? '' };
        break;
      case 'NEach':
        k = { tag: 'NEach', src: cellId(fields['src'] ?? 0), kids: childEntries };
        break;
      case 'NImg':
        k = { tag: 'NImg', src: text ?? '', alt: content.get(`${path}/alt`) ?? '' };
        break;
      case 'NGrid':
        k = {
          tag: 'NGrid',
          cols: COLS_CODES[fields['cols'] ?? 0] as Cols,
          gap: code(GAP_CODES, fields['gap'] ?? 2, path, 'gap') as SpaceRank,
          kids: childEntries,
        };
        break;
      case 'NScreen':
        k = { tag: 'NScreen', at: cellId(fields['at'] ?? 0), kids: childEntries };
        break;
      default: {
        return refusal('projection_unknown_kind', path + '/' + (kindName as string));
      }
    }
    return { ...base, k };
  };

  // A single root, or an implicit NStack wrapping multiple top-level nodes.
  let root: Node;
  if (topLevel.length === 0) {
    return refusal('projection:missing_node', 'root');
  } else if (topLevel.length === 1) {
    const r = build(topLevel[0]!, state[topLevel[0]!]!);
    if (r instanceof RefusalError) return r;
    root = r;
  } else {
    const kids: ChildEntry[] = topLevel.map((p, i) => {
      const built = build(p, state[p]!);
      if (built instanceof RefusalError) throw built;
      return { id: p, pos: posOf(i), k: built.k, style: built.style, role: 'none' };
    });
    root = {
      id: 'root',
      style: {},
      role: 'none',
      k: { tag: 'NStack', dir: 'v', gap: 'within', kids },
    };
  }

  return { v: 0, cells, edges, root, clock };
  } catch (err) {
    if (err instanceof RefusalError) return err;
    throw err;
  }
}
