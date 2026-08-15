//! IR document types — the canonical document model from the Haxe authority.
//! One spelling, every projection. These mirror kernel/ir/Ir.hx exactly so the
//! web seam can consume what Haxe produces — no translation, no handoff.
//!
//! Reference: ~/Desktop/valoric/kernel/ir/Ir.hx

// --- identity types -------------------------------------------------------

/** [a-z][a-z0-9-]{0,63}; unique per tree */
export type NodeId = string;

/** Same charset, separate namespace; unique per app */
export type CellId = string;

// --- enums ----------------------------------------------------------------

export type Dir = "h" | "v";

export type Cols = "2" | "3" | "4" | "6";

export type SpaceRank =
  | "micro"
  | "inline"
  | "within-group"
  | "group-pad"
  | "between-groups"
  | "between-sections"
  | "page";

export type Ty = "int" | "str" | "bool" | { list: Ty } | { rec: Field[] };

export interface Field {
  readonly name: string;
  readonly ty: Ty;
}

export type Kind =
  | "stack"
  | "text"
  | "button"
  | "input"
  | "each"
  | "img"
  | "grid"
  | "screen"
  | "checkout";

export type Role =
  | "head"
  | "sub"
  | "body"
  | "note"
  | "nav"
  | "item"
  | "media"
  | "val"
  | "none";

export type Slot = "text" | "label";

export type FnName =
  | "id-str"
  | "upper"
  | "show-int"
  | "show-bool"
  | "read-int"
  | "count";

export type BinOp = "+" | "-" | "*" | "/" | "%";

// --- values ---------------------------------------------------------------

export type Val =
  | { t: "int"; v: number }
  | { t: "str"; v: string }
  | { t: "bool"; v: boolean }
  | { t: "list"; of: Ty; items: Val[] }
  | { t: "rec"; fields: { readonly [k: string]: Val } };

// --- expressions -----------------------------------------------------------

export type Expr =
  | { t: "lit"; v: Val }
  | { t: "cell"; c: CellId }
  | { t: "field"; name: string }
  | { t: "bin"; op: BinOp; l: Expr; r: Expr }
  | { t: "fn"; f: FnName; of: Expr };

// --- actions --------------------------------------------------------------

export type ActionData =
  | { a: "set"; cell: CellId; to: Val }
  | { a: "toggle"; path: { root: CellId; steps: PathStep[] } }
  | { a: "incr"; cell: CellId }
  | { a: "append"; list: CellId; seq: CellId; fields: AField[] }
  | { a: "drop"; list: CellId; key: Expr }
  | { a: "patch"; path: { root: CellId; steps: PathStep[] }; to: Val }
  | { a: "move"; from: CellId; to: CellId; key: string; before: string | null };

export interface AField {
  readonly name: string;
  readonly from: Expr;
}

export type PathStep =
  | { k: string; v: "" }
  | { k: "field"; v: string };

// --- cells ----------------------------------------------------------------

export interface Cell {
  readonly id: CellId;
  readonly ty: Ty;
  readonly init?: Val;
  readonly from?: Expr;
}

// --- edges ----------------------------------------------------------------

export interface EdgeData {
  readonly src: string;
  readonly fn: FnName;
  readonly dst: NodeId;
  readonly slot: Slot;
}

// --- style ----------------------------------------------------------------

export interface IrStyle {
  readonly align?: "left" | "center" | "right";
  readonly bg?: string;
  readonly fg?: string;
  readonly family?: "sans" | "serif" | "mono";
  readonly weight?: "light" | "med" | "bold";
  readonly step?: string;
  readonly track?: "tight" | "wide";
  readonly measure?: "text" | "narrow" | "wide" | "full";
  readonly pad?: SpaceRank;
  readonly radius?: string;
  readonly shadow?: string;
  readonly border?: { w: string; p: string };
  readonly motion?: string;
}

// --- nodes ----------------------------------------------------------------

export interface ChildEntry {
  readonly id: NodeId;
  readonly pos: string;
  readonly k: NodeKind;
  readonly style?: IrStyle;
  readonly role?: Role;
  readonly x?: number;
  readonly y?: number;
  readonly w?: number;
  readonly h?: number;
}

export type NodeKind =
  | { k: "stack"; dir: Dir; gap: SpaceRank; kids: ChildEntry[] }
  | { k: "text"; content: string }
  | { k: "button"; label: string; act: ActionData }
  | { k: "input"; cell: CellId; placeholder: string }
  | { k: "each"; src: CellId; kids: ChildEntry[] }
  | { k: "img"; src: string; alt: string }
  | { k: "grid"; cols: Cols; gap: SpaceRank; kids: ChildEntry[] }
  | { k: "screen"; at: CellId; kids: ChildEntry[] }
  | { k: "checkout"; label: string; list: CellId };

export interface Node {
  readonly id: NodeId;
  readonly k: NodeKind;
  readonly style?: IrStyle;
  readonly role?: Role;
}

// --- the app --------------------------------------------------------------

export interface IrApp {
  readonly v: number;
  readonly cells: Cell[];
  readonly edges: EdgeData[];
  readonly root: Node;
  readonly clock?: CellId;
  readonly fork?: unknown;
}

// --- wire format (what Haxe Ser produces) ---------------------------------
//! The wire format uses short keys. This is what we parse from JSON.

export interface WireNode {
  readonly id: string;
  readonly k: Kind;
  readonly dir?: Dir;
  readonly gap?: SpaceRank;
  readonly kids?: WireChild[];
  readonly content?: string;
  readonly label?: string;
  readonly act?: WireAction;
  readonly cell?: CellId;
  readonly placeholder?: string;
  readonly src?: string;
  readonly alt?: string;
  readonly cols?: Cols;
  readonly at?: CellId;
  readonly list?: CellId;
  readonly style?: IrStyle;
  readonly role?: Role;
}

export interface WireChild {
  readonly id: string;
  readonly pos: string;
  readonly k: Kind;
  readonly dir?: Dir;
  readonly gap?: SpaceRank;
  readonly kids?: WireChild[];
  readonly content?: string;
  readonly label?: string;
  readonly act?: WireAction;
  readonly cell?: CellId;
  readonly placeholder?: string;
  readonly src?: string;
  readonly alt?: string;
  readonly cols?: Cols;
  readonly at?: CellId;
  readonly list?: CellId;
  readonly style?: IrStyle;
  readonly role?: Role;
  readonly x?: number;
  readonly y?: number;
  readonly w?: number;
  readonly h?: number;
}

export interface WireAction {
  readonly a: string;
  readonly cell?: CellId;
  readonly to?: WireVal;
  readonly path?: { root: string; steps: { k: string; v: string }[] };
  readonly list?: CellId;
  readonly seq?: CellId;
  readonly fields?: { name: string; from: WireExpr }[];
  readonly key?: WireExpr;
  readonly from?: CellId;
  readonly to_cell?: CellId;
  readonly before?: string | null;
}

export type WireVal =
  | { t: "int"; v: number }
  | { t: "str"; v: string }
  | { t: "bool"; v: boolean }
  | { t: "list"; of: WireTy; items: WireVal[] }
  | { t: "rec"; fields: { k: string; v: string }[] };

export type WireTy =
  | { t: "int" }
  | { t: "str" }
  | { t: "bool" }
  | { t: "list"; of: WireTy }
  | { t: "rec"; fields: { name: string; ty: WireTy }[] };

export type WireExpr =
  | { lit: WireVal }
  | { cell: CellId }
  | { field: string }
  | { op: BinOp; l: WireExpr; r: WireExpr }
  | { fn: FnName; of: WireExpr };
