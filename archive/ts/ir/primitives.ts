//! The primitive vocabulary — the IR's pure data shapes. This is the
//! foundation every other car-part consumes: studio renders it, codex emits
//! it, phases orchestrate it, mcp drives it. NOTHING in this module performs
//! a transform or a conversion — those live in the parts that consume these
//! shapes (toApp, renderState, the emitters). Data here; logic elsewhere.
//!
//! The Rosen framing — "UI is just rectangles" — is the philosophy. These
//! types are the implementation: every surface bottoms out as composable
//! rectangles with size, position, content, and behavior. A `Node` is a
//! rectangle; a `NodeKind` is the variant that fills it.
//!
//! Constructive by design: types represent only valid states. `Dir` is
//! `'h' | 'v'`, not any string. `SpaceRank` is the seven-step scale, not a
//! free integer. Parse unstructured inputs at the boundary (toApp); once
//! parsed, downstream parts assume structural correctness.

// ---------------------------------------------------------------------------
// Scalar vocabularies (the leaf-level choices a builder can express)
// ---------------------------------------------------------------------------

/** A cell's value type. The kernel stores cells; nodes reference them. */
export type Ty = 'int' | 'str' | 'bool';

/** Stack direction. */
export type Dir = 'h' | 'v';

/**
 * The seven-step spacing scale (constructive: a rank is one of these seven,
 * never a free number). Ordered from tightest to loosest — `gap` comparisons
 * are index comparisons.
 */
export type SpaceRank =
  | 'micro'
  | 'inline'
  | 'within'
  | 'groupPad'
  | 'between'
  | 'sections'
  | 'page';

/** Grid column count (constructive: only these four are representable). */
export type Cols = 2 | 3 | 4 | 6;

/**
 * Semantic role a node plays in the document. Drives accessibility and
 * emitter treatment — a `head` becomes an H1, a `nav` becomes a nav element.
 */
export type Role = 'head' | 'sub' | 'body' | 'note' | 'nav' | 'item' | 'media' | 'val' | 'none';

/** Wire transform function name. */
export type FnName = 'id' | 'upper' | 'showInt' | 'showBool' | 'readInt' | 'count';

/** Wire target slot name. */
export type SlotName = 'text' | 'label';

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

/**
 * A rectangle's geometry. Constructive: integer-only coordinates (no
 * sub-pixel drift across targets). All fields optional — an absent field
 * means "the layout engine decides." When present, a field is a contract.
 */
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

// ---------------------------------------------------------------------------
// Behavior (state + actions)
// ---------------------------------------------------------------------------

/** A stateful cell. The kernel stores these; nodes read and write by id. */
export interface Cell {
  readonly id: string;
  readonly ty: Ty;
  readonly init: number;
}

/** An action a node can fire against a cell. */
export type ActionData =
  | { readonly tag: 'set'; readonly cell: string; readonly to: number }
  | { readonly tag: 'toggle'; readonly cell: string }
  | { readonly tag: 'incr'; readonly cell: string };

// ---------------------------------------------------------------------------
// The node vocabulary (the rectangle variants)
// ---------------------------------------------------------------------------

/**
 * The variant that fills a rectangle. This is the core of the IR: every
 * visible thing is a `NodeKind`. Constructive — each variant carries exactly
 * the fields it needs, no more. The tag union makes invalid states
 * unrepresentable (a stack without a direction is a type error).
 */
export type NodeKind =
  | { readonly tag: 'NStack'; readonly dir: Dir; readonly gap: SpaceRank; readonly kids: readonly ChildEntry[] }
  | { readonly tag: 'NText'; readonly content: string }
  | { readonly tag: 'NButton'; readonly label: string; readonly act: ActionData }
  | { readonly tag: 'NInput'; readonly cell: string; readonly placeholder: string }
  | { readonly tag: 'NEach'; readonly src: string; readonly kids: readonly ChildEntry[] }
  | { readonly tag: 'NImg'; readonly src: string; readonly alt: string }
  | { readonly tag: 'NGrid'; readonly cols: Cols; readonly gap: SpaceRank; readonly kids: readonly ChildEntry[] }
  | { readonly tag: 'NScreen'; readonly at: string; readonly kids: readonly ChildEntry[] };

/** A child node, positioned in its parent by `pos`. */
export interface ChildEntry {
  readonly id: string;
  readonly pos: string;
  readonly k: NodeKind;
  readonly style: Style;
  readonly role: Role;
}

/** A positioned, styled node in the document tree. */
export interface Node {
  readonly id: string;
  readonly k: NodeKind;
  readonly style: Style;
  readonly role: Role;
}

/** A wire: a transform from one cell's value to another node's slot. */
export interface EdgeData {
  readonly src: string;
  readonly fn: FnName;
  readonly dst: string;
  readonly slot: SlotName;
}

// ---------------------------------------------------------------------------
// The document
// ---------------------------------------------------------------------------

/**
 * The canonical document — the thing every part projects from. An `App` is
 * cells (state), edges (wiring), a root node (the rectangle tree), and an
 * optional clock. This is the single source of truth; canvas, preview,
 * inspector, and code emitters are all projections over an `App`.
 */
export interface App {
  readonly v: number;
  readonly cells: readonly Cell[];
  readonly edges: readonly EdgeData[];
  readonly root: Node;
  readonly clock: string | null;
}

// ---------------------------------------------------------------------------
// Vocabulary constants (constructive enumerations, the positive space)
// ---------------------------------------------------------------------------

export const KINDS = ['NStack', 'NText', 'NButton', 'NInput', 'NEach', 'NImg', 'NGrid', 'NScreen'] as const;
export type KindName = (typeof KINDS)[number];

export const TYS = ['int', 'str', 'bool'] as const;

export const SPACE_RANKS: readonly SpaceRank[] = [
  'micro', 'inline', 'within', 'groupPad', 'between', 'sections', 'page',
] as const;

export const COLS_VALUES: readonly Cols[] = [2, 3, 4, 6] as const;

export const ROLES: readonly Role[] = [
  'head', 'sub', 'body', 'note', 'nav', 'item', 'media', 'val', 'none',
] as const;

export const FNS: readonly FnName[] = ['id', 'upper', 'showInt', 'showBool', 'readInt', 'count'] as const;
export const SLOTS: readonly SlotName[] = ['text', 'label'] as const;
export const DIRS: readonly Dir[] = ['h', 'v'] as const;
