//! The shell's one statechart (workspace 10.6, D45): the page region, the
//! parallel panel regions (per page, per side: closed/open/half), and the
//! view toggles all fold through one `transition`. The machine's `dup` is
//! the one copy literal — no field is ever written in place — and an event
//! the machine does not carry refuses by returning null (the caller keeps
//! its state). The gate (test-statechart.ts) reads shell.ts and proves the
//! shell writes no region field directly.

export type PageKind = "design" | "logic" | "motion";

export interface WorkspaceState {
  page: PageKind;
  sel: string | null;
  left: number;
  right: number;
  lopen: boolean[];
  ropen: boolean[];
  lhalf: boolean[];
  rhalf: boolean[];
  frame: string;
  words: boolean;
  peek: boolean;
  playing: boolean;
  tl: number;
  rules: boolean;
  aspect: boolean;
  history: boolean;
  reads: boolean;
  monochrome: boolean;
  theme: "dark" | "light";
  zoom: number;
  panX: number;
  panY: number;
}

export type PanelSide = 0 | 1;
export type PanelState = "closed" | "open" | "half";

export type ViewToggle =
  | "words"
  | "rules"
  | "aspect"
  | "history"
  | "reads"
  | "peek"
  | "playing"
  | "monochrome"
  | "theme";

export type ShellEvent =
  | { readonly kind: "page"; readonly page: PageKind }
  | {
      readonly kind: "panel";
      readonly page: PageKind;
      readonly side: PanelSide;
      readonly to: PanelState;
    }
  | { readonly kind: "toggle"; readonly name: ViewToggle }
  | { readonly kind: "history"; readonly on: boolean }
  | { readonly kind: "frame"; readonly frame: string }
  | { readonly kind: "zoom"; readonly delta?: number; readonly reset?: boolean }
  | {
      readonly kind: "pan";
      readonly dx: number;
      readonly dy: number;
      readonly reset?: boolean;
    };

const PAGES: readonly PageKind[] = ["design", "logic", "motion"];

/** The one copy literal: every transition and every direct session write
 * copies through this, so a field added to the state fails to compile
 * rather than resetting on a transition. */
export function dup(s: WorkspaceState): WorkspaceState {
  return {
    page: s.page,
    sel: s.sel,
    left: s.left,
    right: s.right,
    lopen: [...s.lopen],
    ropen: [...s.ropen],
    lhalf: [...s.lhalf],
    rhalf: [...s.rhalf],
    frame: s.frame,
    words: s.words,
    peek: s.peek,
    playing: s.playing,
    tl: s.tl,
    rules: s.rules,
    aspect: s.aspect,
    history: s.history,
    reads: s.reads,
    monochrome: s.monochrome,
    theme: s.theme,
    zoom: s.zoom,
    panX: s.panX,
    panY: s.panY,
  };
}

/** The machine's one seam: an event folds to a new state or refuses (null).
 * The input is never mutated; the panel ladder is total over the three
 * states and is the only writer of the four panel arrays. */
export function transition(
  state: WorkspaceState,
  event: ShellEvent,
): WorkspaceState | null {
  const next = dup(state);
  switch (event.kind) {
    case "page": {
      if (!PAGES.includes(event.page)) return null;
      next.page = event.page;
      return next;
    }
    case "panel": {
      const idx = PAGES.indexOf(event.page);
      if (idx === -1) return null;
      if (event.side !== 0 && event.side !== 1) return null;
      const open = event.to !== "closed";
      const half = event.to === "half";
      if (event.side === 0) {
        next.lopen[idx] = open;
        next.lhalf[idx] = half;
      } else {
        next.ropen[idx] = open;
        next.rhalf[idx] = half;
      }
      return next;
    }
    case "toggle": {
      switch (event.name) {
        case "words":
          next.words = !next.words;
          return next;
        case "rules":
          next.rules = !next.rules;
          return next;
        case "aspect":
          next.aspect = !next.aspect;
          return next;
        case "history":
          next.history = !next.history;
          return next;
        case "reads":
          next.reads = !next.reads;
          return next;
        case "monochrome":
          next.monochrome = !next.monochrome;
          return next;
        case "theme":
          next.theme = next.theme === "dark" ? "light" : "dark";
          return next;
        case "peek":
          next.peek = !next.peek;
          return next;
        case "playing":
          next.playing = !next.playing;
          return next;
        default:
          return null;
      }
    }
    case "history": {
      next.history = event.on;
      return next;
    }
    case "frame": {
      if (event.frame.length === 0) return null;
      next.frame = event.frame;
      return next;
    }
    case "zoom": {
      if (event.reset) {
        next.zoom = 0;
        next.panX = 0;
        next.panY = 0;
      } else {
        next.zoom = Math.max(
          -0.8,
          Math.min(4.0, next.zoom + (event.delta ?? 0)),
        );
      }
      return next;
    }
    case "pan": {
      if (event.reset) {
        next.panX = 0;
        next.panY = 0;
      } else {
        next.panX += event.dx;
        next.panY += event.dy;
      }
      return next;
    }
    default:
      return null;
  }
}
