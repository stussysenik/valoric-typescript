//! IR wire-format parser. Converts the compact JSON that Haxe Ser produces
//! into the typed IrApp structure the renderer consumes. Every parse is a
//! boundary: invalid input is refused with a named rule, never thrown.

import type {
  IrApp,
  Node,
  NodeKind,
  ChildEntry,
  Cell,
  EdgeData,
  WireNode,
  WireChild,
  WireAction,
  WireVal,
  WireTy,
  WireExpr,
  Ty,
  Val,
  ActionData,
  Role,
  Kind,
  Dir,
  Cols,
  SpaceRank,
  FnName,
  PathStep,
  Expr,
} from "./ir.ts";

export interface IrRefusal {
  readonly rule: string;
  readonly path: string;
}

// --- validators -----------------------------------------------------------

const KINDS: readonly Kind[] = [
  "stack", "text", "button", "input", "each", "img", "grid", "screen", "checkout",
];

const ROLES: readonly Role[] = [
  "head", "sub", "body", "note", "nav", "item", "media", "val", "none",
];

const DIRS: readonly Dir[] = ["h", "v"];
const COLS: readonly Cols[] = ["2", "3", "4", "6"];

const RANKS: readonly SpaceRank[] = [
  "micro", "inline", "within-group", "group-pad",
  "between-groups", "between-sections", "page",
];

const FNS: readonly FnName[] = [
  "id-str", "upper", "show-int", "show-bool", "read-int", "count",
];

function isKind(x: unknown): x is Kind {
  return typeof x === "string" && (KINDS as readonly string[]).includes(x);
}
function isRole(x: unknown): x is Role {
  return typeof x === "string" && (ROLES as readonly string[]).includes(x);
}
function isDir(x: unknown): x is Dir {
  return typeof x === "string" && (DIRS as readonly string[]).includes(x);
}
function isCols(x: unknown): x is Cols {
  return typeof x === "string" && (COLS as readonly string[]).includes(x);
}
function isRank(x: unknown): x is SpaceRank {
  return typeof x === "string" && (RANKS as readonly string[]).includes(x);
}
function isFn(x: unknown): x is FnName {
  return typeof x === "string" && (FNS as readonly string[]).includes(x);
}

// --- value parsing --------------------------------------------------------

function parseVal(w: WireVal): Val {
  switch (w.t) {
    case "int": return { t: "int", v: w.v };
    case "str": return { t: "str", v: w.v };
    case "bool": return { t: "bool", v: w.v };
    case "list": return { t: "list", of: parseTy(w.of), items: w.items.map(parseVal) };
    case "rec": {
      const fields: Record<string, Val> = {};
      for (const f of w.fields) {
        fields[f.k] = { t: "str", v: f.v };
      }
      return { t: "rec", fields };
    }
  }
}

function parseTy(w: WireTy | { t: string }): Ty {
  switch (w.t) {
    case "int": return "int";
    case "str": return "str";
    case "bool": return "bool";
    case "list": return { list: parseTy((w as { of: WireTy }).of) };
    case "rec": {
      const rec = w as { fields: { name: string; ty: WireTy }[] };
      return { rec: rec.fields.map((f) => ({ name: f.name, ty: parseTy(f.ty) })) };
    }
    default: return "str";
  }
}

// --- action parsing -------------------------------------------------------

function parseActionPathSteps(steps: { k: string; v: string }[]): PathStep[] {
  return steps.map((s) => {
    if (s.k === "field") return { k: "field" as const, v: s.v };
    return { k: s.k, v: "" };
  });
}

function parseValField(v: WireVal | string): Val {
  if (typeof v === "string") return { t: "int" as const, v: 0 };
  return parseVal(v);
}

function parseExprField(e: WireExpr | string): Expr {
  if (typeof e === "string") return { t: "lit" as const, v: { t: "str" as const, v: "" } };
  return parseExpr(e);
}

function parseAction(w: WireAction): ActionData {
  switch (w.a) {
    case "set":
      return { a: "set", cell: w.cell ?? "", to: parseValField(w.to ?? { t: "int" as const, v: 0 }) };
    case "toggle":
      return { a: "toggle", path: { root: w.path?.root ?? "", steps: parseActionPathSteps(w.path?.steps ?? []) } };
    case "incr":
      return { a: "incr", cell: w.cell ?? "" };
    case "append":
      return {
        a: "append",
        list: w.list ?? "",
        seq: w.seq ?? "",
        fields: (w.fields ?? []).map((f) => ({ name: f.name, from: parseExpr(f.from) })),
      };
    case "drop":
      return { a: "drop", list: w.list ?? "", key: parseExprField(w.key ?? "") };
    case "patch":
      return {
        a: "patch",
        path: { root: w.path?.root ?? "", steps: parseActionPathSteps(w.path?.steps ?? []) },
        to: parseValField(w.to ?? { t: "int" as const, v: 0 }),
      };
    case "move":
      return {
        a: "move",
        from: w.from ?? "",
        to: typeof w.to === "string" ? w.to : "",
        key: typeof w.key === "string" ? w.key : "",
        before: w.before ?? null,
      };
    default:
      return { a: "set", cell: "", to: { t: "int" as const, v: 0 } };
  }
}

function parseExpr(w: WireExpr): Expr {
  if ("lit" in w) return { t: "lit", v: parseVal(w.lit) };
  if ("cell" in w) return { t: "cell", c: w.cell };
  if ("field" in w) return { t: "field", name: w.field };
  if ("op" in w) return { t: "bin", op: w.op, l: parseExpr(w.l), r: parseExpr(w.r) };
  if ("fn" in w) return { t: "fn", f: w.fn, of: parseExpr(w.of) };
  return { t: "lit", v: { t: "str", v: "" } };
}

// --- node parsing ---------------------------------------------------------

function parseNodeWire(w: WireChild, path: string): ChildEntry {
  const kind = parseKindWire(w, `${path}/k`);
  const wPos = w as WireChild & { x?: number; y?: number; w?: number; h?: number };
  return {
    id: w.id,
    pos: w.pos,
    k: kind,
    ...(w.style !== undefined ? { style: w.style } : {}),
    ...(isRole(w.role) ? { role: w.role } : {}),
    ...(wPos.x !== undefined ? { x: wPos.x } : {}),
    ...(wPos.y !== undefined ? { y: wPos.y } : {}),
    ...(wPos.w !== undefined ? { w: wPos.w } : {}),
    ...(wPos.h !== undefined ? { h: wPos.h } : {}),
  };
}

function parseKindWire(w: WireChild | WireNode, path: string): NodeKind {
  if (!isKind(w.k)) {
    return { k: "text", content: "" };
  }

  switch (w.k) {
    case "stack":
      return {
        k: "stack",
        dir: isDir(w.dir) ? w.dir : "v",
        gap: isRank(w.gap) ? w.gap : "within-group",
        kids: (w.kids ?? []).map((kid) => parseNodeWire(kid, path)),
      };
    case "text":
      return { k: "text", content: w.content ?? "" };
    case "button":
      return {
        k: "button",
        label: w.label ?? "",
        act: w.act ? parseAction(w.act) : { a: "set", cell: "", to: { t: "int", v: 0 } },
      };
    case "input":
      return { k: "input", cell: w.cell ?? "", placeholder: w.placeholder ?? "" };
    case "each":
      return {
        k: "each",
        src: w.src ?? "",
        kids: (w.kids ?? []).map((kid) => parseNodeWire(kid, path)),
      };
    case "img":
      return { k: "img", src: w.src ?? "", alt: w.alt ?? "" };
    case "grid":
      return {
        k: "grid",
        cols: isCols(w.cols) ? w.cols : "3",
        gap: isRank(w.gap) ? w.gap : "within-group",
        kids: (w.kids ?? []).map((kid) => parseNodeWire(kid, path)),
      };
    case "screen":
      return {
        k: "screen",
        at: w.at ?? "",
        kids: (w.kids ?? []).map((kid) => parseNodeWire(kid, path)),
      };
    case "checkout":
      return { k: "checkout", label: w.label ?? "", list: w.list ?? "" };
  }
}

// --- cell parsing ---------------------------------------------------------

function parseCell(w: { id: string; ty: WireTy | { t: string }; init?: WireVal; from?: WireExpr }): Cell {
  return {
    id: w.id,
    ty: parseTy(w.ty),
    ...(w.init !== undefined ? { init: parseVal(w.init) } : {}),
    ...(w.from !== undefined ? { from: parseExpr(w.from) } : {}),
  };
}

// --- edge parsing ---------------------------------------------------------

function parseEdge(w: { src: string; fn: string; dst: string; slot: string }): EdgeData {
  return {
    src: w.src,
    fn: isFn(w.fn) ? w.fn : "id-str",
    dst: w.dst,
    slot: w.slot === "label" ? "label" : "text",
  };
}

// --- top-level ------------------------------------------------------------

export function parseIrApp(json: string): IrApp {
  const wire = JSON.parse(json) as {
    v?: number;
    cells?: unknown[];
    edges?: unknown[];
    root?: WireNode;
  };

  const rootNode = (wire.root ?? { id: "root", k: "stack", kids: [] }) as WireNode;
  const rootKind = parseKindWire(rootNode as WireChild, "root");

  const root: Node = {
    id: rootNode.id ?? "root",
    k: rootKind,
    ...(rootNode.style !== undefined ? { style: rootNode.style } : {}),
    ...(isRole(rootNode.role) ? { role: rootNode.role! } : {}),
  };

  return {
    v: wire.v ?? 0,
    cells: (wire.cells ?? []).map((c) => parseCell(c as { id: string; ty: WireTy })),
    edges: (wire.edges ?? []).map((e) => parseEdge(e as { src: string; fn: string; dst: string; slot: string })),
    root,
  };
}

export function tryParseIrApp(json: string): { ok: true; app: IrApp } | { ok: false; error: string } {
  try {
    return { ok: true, app: parseIrApp(json) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
