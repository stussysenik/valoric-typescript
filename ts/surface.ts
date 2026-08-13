//! The surface — a pure function of AppState, re-run on every change. UI = f(state):
//! one render, no component-local model, so the face is never out of sync with the
//! kernel. Every control wires to a Store intent; every intent gets a deterministic,
//! visible response (the robotics feedback contract). Chat/proposals are honest
//! stubs — the golem relay is NOT PROVEN without a provisioned key (§24.1).

import type { AppState } from "./store.ts";
import { FIELD_BOUNDS, Store } from "./store.ts";
import { Effect } from "effect";

const BOUNDED_FIELDS = Object.keys(FIELD_BOUNDS);

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export class Surface {
  private readonly app = document.getElementById("app")!;
  constructor(private readonly store: Store) {}

  /** Mount once: subscribe, and every state change re-renders the whole tree. */
  mount(): void {
    this.store.subscribe((state) => this.render(state));
  }

  /** Run a self-contained effect on effect's default runtime. */
  private runEffect(effect: Effect.Effect<void, never>): void {
    void Effect.runPromise(effect);
  }

  private render(state: AppState): void {
    this.app.replaceChildren();

    if (state.status === "booting") {
      this.app.appendChild(el("div", "loading", "booting kernel…"));
      return;
    }
    if (state.status === "error" && state.bootError) {
      const box = el("div", "err");
      box.textContent = `kernel boot failed: ${state.bootError}`;
      this.app.appendChild(box);
      return;
    }

    this.app.appendChild(this.renderBar(state));
    this.app.appendChild(this.renderCanvas(state));
    this.app.appendChild(this.renderDescribe(state));
    this.app.appendChild(this.renderRewind(state));
    this.app.appendChild(this.renderDataTree(state));
    this.app.appendChild(this.renderHistory(state));
    this.app.appendChild(this.renderChatStub());
    this.app.appendChild(this.renderFoot(state));
  }

  private renderBar(state: AppState): HTMLElement {
    const bar = el("div", "bar");
    bar.appendChild(el("div", "brand", "VALORIC · point · describe · rewind"));

    const status = el("div", "status");
    const dot = el("span", "badge");
    dot.textContent = state.error ? "refusal" : "live";
    dot.style.borderColor = state.error ? "var(--head)" : "var(--ok)";
    status.appendChild(dot);

    const count = el("span", "badge");
    count.textContent = `${Object.keys(state.doc).length} nodes · ${state.branch.length} commits`;
    status.appendChild(count);

    bar.appendChild(status);
    return bar;
  }

  private renderCanvas(state: AppState): HTMLElement {
    const panel = el("div", "panel");
    panel.appendChild(el("h2", undefined, "point — click a cell to place a node"));

    const canvas = el("div", "canvas");
    const grid = el("div", "grid");
    for (let i = 0; i < 150; i++) {
      const cell = el("div", "cell");
      cell.title = `cell ${i}`;
      cell.addEventListener("click", () => {
        const x = (i % 15) * 32;
        const y = Math.floor(i / 15) * 32;
        const path = `cell/${i}`;
        this.runEffect(this.store.setField(path, "x", String(x)));
        this.runEffect(this.store.setField(path, "y", String(y)));
      });
      grid.appendChild(cell);
    }

    const dots = el("div", "dots");
    for (const [path, fields] of Object.entries(state.doc)) {
      const x = fields.x;
      const y = fields.y;
      if (typeof x === "number" && typeof y === "number") {
        const dot = el("div", "dot");
        dot.style.left = `${x}px`;
        dot.style.top = `${y}px`;
        dot.title = path;
        dots.appendChild(dot);
      }
    }
    canvas.appendChild(grid);
    canvas.appendChild(dots);
    panel.appendChild(canvas);
    return panel;
  }

  private renderDescribe(state: AppState): HTMLElement {
    const panel = el("div", "panel");
    panel.appendChild(el("h2", undefined, "describe — edit the selected leaf"));

    if (!state.selected) {
      panel.appendChild(el("p", "hint", "click a node in the tree below to edit its fields."));
      return panel;
    }

    const form = el("div", "describe");
    for (const field of BOUNDED_FIELDS) {
      const live = state.doc[state.selected.path]?.[field];
      if (live === undefined) continue;
      const wrap = el("label");
      wrap.appendChild(el("span", undefined, `${field} [${FIELD_BOUNDS[field]!.min},${FIELD_BOUNDS[field]!.max}]`));
      const input = el("input");
      input.value = state.fieldValue;
      input.disabled = state.selected.field !== field;
      input.addEventListener("focus", () => this.store.selectField(state.selected!.path, field));
      input.addEventListener("input", (e) => this.store.setFieldValue((e.target as HTMLInputElement).value));
      input.addEventListener("change", (e) =>
        this.runEffect(this.store.setField(state.selected!.path, field, (e.target as HTMLInputElement).value)),
      );
      wrap.appendChild(input);
      form.appendChild(wrap);
    }
    panel.appendChild(form);
    return panel;
  }

  private renderRewind(state: AppState): HTMLElement {
    const panel = el("div", "panel");
    panel.appendChild(el("h2", undefined, "rewind — undo / redo the version DAG"));

    const bar = el("div", "rewind-bar");
    const undo = el("button", undefined, "⟲ undo");
    undo.disabled = !state.canUndo;
    undo.addEventListener("click", () => this.runEffect(this.store.undo()));
    bar.appendChild(undo);

    const redo = el("button", undefined, "redo ⟳");
    redo.disabled = !state.canRedo;
    redo.addEventListener("click", () => this.runEffect(this.store.redo()));
    bar.appendChild(redo);

    const pos = el("span", "pos");
    const idx = state.branch.findIndex(([id]) => id === state.head);
    pos.textContent = idx >= 0 ? `commit ${idx + 1} / ${state.branch.length}` : "head";
    bar.appendChild(pos);

    panel.appendChild(bar);

    if (state.error) {
      const err = el("p", "err");
      err.style.margin = "8px 0 0";
      err.textContent = state.error;
      err.addEventListener("click", () => this.store.clearError());
      err.title = "click to dismiss";
      panel.appendChild(err);
    }
    return panel;
  }

  private renderDataTree(state: AppState): HTMLElement {
    const panel = el("div", "panel");
    panel.appendChild(el("h2", undefined, "data tree — the folded kernel state"));

    const tree = el("div", "tree");
    const paths = Object.keys(state.doc).toSorted();
    if (paths.length === 0) {
      tree.appendChild(el("p", "hint", "empty document — place a node on the canvas to begin."));
    }
    for (const path of paths) {
      const node = el("div", "node");
      node.appendChild(el("div", "path", path));
      const fields = el("div", "field");
      for (const [k, v] of Object.entries(state.doc[path]!)) {
        const fk = el("span", "k", `${k}:`);
        const fv = el("span", "v", String(v));
        fields.appendChild(fk);
        fields.appendChild(fv);
      }
      node.appendChild(fields);
      node.style.cursor = "pointer";
      node.addEventListener("click", () => {
        const firstField = Object.keys(state.doc[path]!)[0];
        if (firstField) this.store.selectField(path, firstField);
      });
      tree.appendChild(node);
    }
    panel.appendChild(tree);
    return panel;
  }

  private renderHistory(state: AppState): HTMLElement {
    const panel = el("div", "panel");
    panel.appendChild(el("h2", undefined, "history — the version DAG, oldest first"));

    const list = el("ul", "branch");
    for (const [id, label, op] of state.branch) {
      const li = el("li");
      if (id === state.head) li.classList.add("head");
      li.appendChild(el("span", "mark", id === state.head ? "◆" : "◇"));
      li.appendChild(el("span", "op", `${op}`));
      li.appendChild(el("span", "vid", `${label} · ${id.slice(0, 8)}`));
      li.addEventListener("click", () => this.store.jump(id));
      li.title = "jump to this version";
      list.appendChild(li);
    }
    if (state.branch.length === 0) {
      list.appendChild(el("li", "muted", "no commits yet"));
    }
    panel.appendChild(list);
    return panel;
  }

  private renderChatStub(): HTMLElement {
    const panel = el("div", "panel chat");
    panel.appendChild(el("h2", undefined, "describe (golem)"));
    const hint = el("span", "hint");
    hint.innerHTML =
      "NOT PROVEN — the golem relay needs a provisioned <code>GOLEM_KEY</code> (§24.1). The local kernel loop above is the live product.";
    panel.appendChild(hint);
    return panel;
  }

  private renderFoot(state: AppState): HTMLElement {
    const foot = el("div", "foot");
    foot.appendChild(el("span", undefined, "local-first · append-only · WASM kernel"));
    foot.appendChild(el("span", "pend", state.error ? "last action refused" : "every action acknowledged"));
    return foot;
  }
}
