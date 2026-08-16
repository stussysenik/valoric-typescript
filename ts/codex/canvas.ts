//! Interactive IR canvas — the "point" verb. Loads an IR project from the
//! corpus, renders nodes as selectable boxes, shows an inspector panel for the
//! selected node. Three verbs: point (select), wire (connect), describe (motion).
//! Reference: ~/Desktop/valoric/ui/Shell.hx (canonical Haxe canvas).

import type { IrApp, NodeKind, ChildEntry, IrStyle } from "../ir.ts";
import { CORPUS_DOCS, loadIrProject, type CorpusDocName } from "../ir-project.ts";

export interface CanvasNode {
  readonly id: string;
  readonly path: string;
  readonly kind: NodeKind;
  readonly style?: IrStyle;
  readonly depth: number;
}

/**
 * Flatten the IR tree into a list of selectable nodes with positions.
 * Each node gets a row-based layout position (depth = indentation level).
 */
function flattenNode(
  app: IrApp,
  node: NodeKind,
  path: string,
  depth: number,
  out: CanvasNode[],
): void {
  out.push({ id: path.split("/").pop() ?? path, path, kind: node, style: undefined, depth });
  switch (node.k) {
    case "stack":
    case "grid":
    case "each":
    case "screen":
      for (const kid of node.kids) {
        flattenNode(app, kid.k, `${path}/${kid.id}`, depth + 1, out);
      }
      break;
  }
}

function flattenRoot(app: IrApp): CanvasNode[] {
  const out: CanvasNode[] = [];
  flattenNode(app, app.root.k, "/root", 0, out);
  return out;
}

function kindLabel(kind: NodeKind): string {
  switch (kind.k) {
    case "stack": return `stack-${kind.dir}`;
    case "grid": return `grid-${kind.cols}`;
    case "text": return `“${kind.content.slice(0, 24)}”`;
    case "button": return `▶ ${kind.label}`;
    case "input": return `⋯ ${kind.placeholder}`;
    case "each": return `each ${kind.src}`;
    case "img": return `🖼 ${kind.alt}`;
    case "screen": return `◻ ${kind.at}`;
    case "checkout": return `$${kind.label}`;
  }
}

export function kindTag(kind: NodeKind): string {
  switch (kind.k) {
    case "stack": return "stack";
    case "grid": return "grid";
    case "text": return "text";
    case "button": return "button";
    case "input": return "input";
    case "each": return "each";
    case "img": return "img";
    case "screen": return "screen";
    case "checkout": return "checkout";
  }
}

/** Render an IrStyle to inline CSS string. */
function styleToCss(style: IrStyle | undefined): string {
  if (!style) return "";
  const parts: string[] = [];
  if (style.fg) parts.push(`color:var(--${style.fg})`);
  if (style.align) parts.push(`text-align:${style.align}`);
  if (style.weight) parts.push(`font-weight:var(--weight-${style.weight})`);
  if (style.pad) parts.push(`padding:var(--space-${style.pad})`);
  if (style.radius) parts.push(`border-radius:var(--radius-${style.radius})`);
  return parts.join(";");
}

export class IrCanvas {
  private app: IrApp | null = null;
  private selectedPath: string | null = null;
  private nodes: CanvasNode[] = [];
  private readonly root: HTMLElement;
  private readonly onSelect: (node: CanvasNode | null) => void;

  constructor(root: HTMLElement, onSelect: (node: CanvasNode | null) => void) {
    this.root = root;
    this.onSelect = onSelect;
  }

  /** Load a corpus document by name. */
  async load(name: CorpusDocName): Promise<void> {
    const result = await loadIrProject(name);
    if (!result.ok || !result.project) return;
    this.app = result.project.app;
    this.nodes = flattenRoot(this.app);
    this.selectedPath = null;
    this.render();
  }

  /** Get the currently selected node. */
  get selected(): CanvasNode | null {
    if (!this.selectedPath) return null;
    return this.nodes.find((n) => n.path === this.selectedPath) ?? null;
  }

  /** Get all document names. */
  static get docs(): ReadonlyArray<CorpusDocName> {
    return CORPUS_DOCS;
  }

  /** Get the loaded app. */
  get currentApp(): IrApp | null {
    return this.app;
  }

  /** Get flattened nodes. */
  get nodeList(): ReadonlyArray<CanvasNode> {
    return this.nodes;
  }

  private selectNode(node: CanvasNode): void {
    this.selectedPath = node.path;
    this.onSelect(node);
    this.render();
  }

  private clearSelection(): void {
    this.selectedPath = null;
    this.onSelect(null);
    this.render();
  }

  /** Re-render the entire canvas. */
  render(): void {
    this.root.replaceChildren();

    if (!this.app) {
      this.root.appendChild(this.emptyState());
      return;
    }

    const toolbar = document.createElement("div");
    toolbar.className = "ir-canvas-toolbar";
    toolbar.appendChild(el("span", "ir-canvas-doc", this.app.root.k));
    toolbar.appendChild(el("span", "ir-canvas-count", `${this.nodes.length} nodes`));
    this.root.appendChild(toolbar);

    const scroll = document.createElement("div");
    scroll.className = "ir-canvas-scroll";

    for (const node of this.nodes) {
      const row = document.createElement("div");
      row.className = `ir-canvas-row ir-canvas-row--${kindTag(node.kind)}`;
      row.dataset.path = node.path;
      if (node.path === this.selectedPath) row.classList.add("is-selected");
      row.style.paddingLeft = `${node.depth * 16 + 8}px`;

      const label = document.createElement("span");
      label.className = "ir-canvas-label";
      label.textContent = node.id;

      const kind = document.createElement("span");
      kind.className = "ir-canvas-kind";
      kind.textContent = kindLabel(node.kind);

      const style = document.createElement("span");
      style.className = "ir-canvas-style";
      style.textContent = styleToCss(node.style);
      style.style.cssText = styleToCss(node.style);

      row.appendChild(label);
      row.appendChild(kind);
      if (node.style) row.appendChild(style);

      row.addEventListener("click", () => this.selectNode(node));
      scroll.appendChild(row);
    }

    this.root.appendChild(scroll);
  }

  private emptyState(): HTMLElement {
    const box = document.createElement("div");
    box.className = "ir-canvas-empty";
    box.textContent = "No document loaded. Select a corpus document to begin.";
    return box;
  }
}

/** Helper: create element with class and text. */
function el(tag: string, className?: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
