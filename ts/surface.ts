//! The surface — a pure function of AppState, re-run on every change. UI = f(state):
//! one render, no component-local model, so the face is never out of sync with the
//! kernel. Every control wires to a Store intent; every intent gets a deterministic,
//! visible response (the robotics feedback contract). Chat/proposals are honest
//! stubs — the golem relay is NOT PROVEN without a provisioned key (§24.1).

import type { AppState } from "./store.ts";
import { FIELD_BOUNDS, Store, type ViewName, type AiProject, type AiNode } from "./store.ts";
import { Effect } from "effect";
import { diffSummary } from "./diff.ts";
import type { IrApp, ChildEntry, Node } from "./ir.ts";
import { loadIrProject, renderProject, CORPUS_DOCS } from "./ir-project.ts";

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
  private irProject: { name: string; app: IrApp } | null = null;
  private irError: string | null = null;
  private latestState: AppState | null = null;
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
    this.latestState = state;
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

    const layout = el("div", "layout");
    layout.appendChild(this.renderBar(state));

    const body = el("div", "layout-body");
    body.appendChild(this.renderSidebar(state));
    body.appendChild(this.renderMainContent(state));
    body.appendChild(this.renderChatPanel(state));
    layout.appendChild(body);

    this.app.appendChild(layout);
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

  private renderSidebar(state: AppState): HTMLElement {
    const sidebar = el("div", "sidebar");

    const nav = el("div", "sidebar-nav");
    const items: Array<{ view: ViewName; label: string; icon: string }> = [
      { view: "projects", label: "Projects", icon: "▦" },
      { view: "canvas", label: "Canvas", icon: "◻" },
      { view: "tree", label: "Tree", icon: "⌹" },
      { view: "history", label: "History", icon: "⟲" },
      { view: "chat", label: "Chat", icon: "⌬" },
      { view: "settings", label: "Settings", icon: "⚙" },
    ];

    for (const item of items) {
      const btn = el("button", "sidebar-item");
      if (state.activeView === item.view) btn.classList.add("active");
      btn.appendChild(el("span", "sidebar-icon", item.icon));
      btn.appendChild(el("span", "sidebar-label", item.label));
      btn.addEventListener("click", () => this.store.setActiveView(item.view));
      nav.appendChild(btn);
    }

    sidebar.appendChild(nav);

    // Footer in sidebar
    const foot = el("div", "sidebar-foot");
    foot.appendChild(el("div", "sidebar-status", state.error ? "refusal" : "live"));
    foot.appendChild(el("div", "sidebar-count", `${Object.keys(state.doc).length} nodes`));
    sidebar.appendChild(foot);

    return sidebar;
  }

  private renderMainContent(state: AppState): HTMLElement {
    const main = el("div", "main-content");

    switch (state.activeView) {
      case "projects":
        main.appendChild(this.renderProjectsView(state));
        break;
      case "canvas":
        main.appendChild(this.renderCanvas(state));
        main.appendChild(this.renderDescribe(state));
        break;
      case "tree":
        main.appendChild(this.renderDataTree(state));
        break;
      case "history":
        main.appendChild(this.renderRewind(state));
        main.appendChild(this.renderHistory(state));
        break;
      case "chat":
        main.appendChild(this.renderChatFull(state));
        break;
      case "settings":
        main.appendChild(this.renderSettings(state));
        break;
    }

    return main;
  }

  private renderChatPanel(state: AppState): HTMLElement {
    const panel = el("div", "chat-panel");
    panel.appendChild(el("h2", "chat-title", "Golem — AI Proposal"));

    // Message list
    const messages = el("div", "chat-messages");
    if (state.chatMessages.length === 0) {
      const empty = el("div", "chat-empty");
      empty.textContent = "Describe what you want to build. The golem proposes changes as diffs — you accept or reject.";
      messages.appendChild(empty);
    } else {
      for (const msg of state.chatMessages) {
        const msgEl = el("div", `chat-msg chat-msg-${msg.role}`);
        const content = el("div", "chat-msg-content");
        content.textContent = msg.content;
        msgEl.appendChild(content);

        // Show AI-generated project if present
        if (msg.aiProject) {
          const project = msg.aiProject;
          const header = el("div", "ai-project-header");
          header.style.fontWeight = "600";
          header.style.marginTop = "8px";
          header.style.color = "var(--accent)";
          header.textContent = `📦 ${project.name}`;
          msgEl.appendChild(header);

          if (project.description) {
            const desc = el("div", "ai-project-desc");
            desc.style.fontSize = "11px";
            desc.style.color = "var(--muted)";
            desc.textContent = project.description;
            msgEl.appendChild(desc);
          }

          const preview = renderAiProject(project);
          preview.style.marginTop = "8px";
          preview.style.border = "1px solid var(--line)";
          preview.style.borderRadius = "6px";
          preview.style.overflow = "hidden";
          msgEl.appendChild(preview);

          const actions = el("div", "chat-diff-actions");
          const accept = el("button", "chat-accept", "✓ accept");
          accept.addEventListener("click", () => {
            this.irProject = { name: project.name, app: aiProjectToIrApp(project) };
            this.store.setActiveView("projects");
          });
          actions.appendChild(accept);
          const reject = el("button", "chat-reject", "✗ reject");
          reject.addEventListener("click", () => {
            // Remove the AI project from the message
            const updated = state.chatMessages.map((m) => {
              if (m.id !== msg.id) return m;
              const { aiProject: _, ...rest } = m;
              return rest;
            });
            this.store["setState"]({ ...state, chatMessages: updated });
          });
          actions.appendChild(reject);
          msgEl.appendChild(actions);
        }

        // Show proposal diff if present
        if (msg.proposal) {
          const diff = msg.proposal;
          const summary = el("div", "chat-diff-summary");
          summary.textContent = diffSummary(diff);
          msgEl.appendChild(summary);

          const actions = el("div", "chat-diff-actions");
          const accept = el("button", "chat-accept", "✓ accept");
          accept.addEventListener("click", () => this.runEffect(this.store.acceptChatProposal(msg.id)));
          actions.appendChild(accept);
          const reject = el("button", "chat-reject", "✗ reject");
          reject.addEventListener("click", () => this.store.rejectProposal());
          actions.appendChild(reject);
          msgEl.appendChild(actions);
        }

        messages.appendChild(msgEl);
      }
    }
    panel.appendChild(messages);

    // Input area
    const inputArea = el("div", "chat-input-area");
    const input = el("input");
    input.placeholder = "Describe what to build…";
    input.value = state.chatInput;
    input.disabled = state.chatStatus === "sending";
    input.addEventListener("input", (e) => this.store.setChatInput((e.target as HTMLInputElement).value));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        this.runEffect(this.store.sendChatMessage());
      }
    });
    inputArea.appendChild(input);

    const sendBtn = el("button", "chat-send", state.chatStatus === "sending" ? "…" : "→");
    sendBtn.disabled = state.chatStatus === "sending" || !state.chatInput.trim();
    sendBtn.addEventListener("click", () => this.runEffect(this.store.sendChatMessage()));
    inputArea.appendChild(sendBtn);
    panel.appendChild(inputArea);

    // Status indicator
    const status = el("div", `chat-status chat-status-${state.chatStatus}`);
    status.textContent =
      state.chatStatus === "sending"
        ? "sending…"
        : state.chatStatus === "error"
          ? "error — check relay"
          : state.chatStatus === "config"
            ? "needs GOLEM_KEY"
            : "ready";
    panel.appendChild(status);

    return panel;
  }

  private renderChatFull(state: AppState): HTMLElement {
    // Full-screen chat view (when "chat" is selected in sidebar)
    const container = el("div", "chat-full");
    container.appendChild(this.renderChatPanel(state));
    return container;
  }

  private renderSettings(state: AppState): HTMLElement {
    const panel = el("div", "panel");
    panel.appendChild(el("h2", undefined, "Settings"));

    const info = el("div", "settings-info");
    info.appendChild(el("div", "settings-row", `Kernel: WASM · ${state.branch.length} commits`));
    info.appendChild(el("div", "settings-row", `Head: ${state.head?.slice(0, 8) ?? "none"}`));
    info.appendChild(el("div", "settings-row", `Doc: ${Object.keys(state.doc).length} nodes`));
    info.appendChild(el("div", "settings-row", `Golem: ${state.chatStatus}`));
    panel.appendChild(info);

    return panel;
  }

  private renderProjectsView(_state: AppState): HTMLElement {
    const container = el("div");
    container.className = "ir-projects-view";
    container.style.display = "flex";
    container.style.flexDirection = "column";
    container.style.gap = "16px";

    // Header
    const header = el("div");
    header.className = "panel";
    header.appendChild(el("h2", undefined, "projects"));
    header.appendChild(el("p", "hint", "Load and render a full IR document from the corpus."));
    container.appendChild(header);

    // Document list
    const listPanel = el("div");
    listPanel.className = "panel";
    listPanel.appendChild(el("h2", undefined, "corpus"));
    const list = el("div");
    list.className = "ir-doc-list";
    list.style.display = "flex";
    list.style.flexWrap = "wrap";
    list.style.gap = "8px";

    for (const doc of CORPUS_DOCS) {
      const item = el("button");
      item.className = "ir-doc-item";
      item.textContent = doc;
      if (this.irProject?.name === doc) {
        item.classList.add("active");
      }
      item.addEventListener("click", () => {
        void this.loadIrDoc(doc);
      });
      list.appendChild(item);
    }
    listPanel.appendChild(list);
    container.appendChild(listPanel);

    // Loaded document viewer
    if (this.irProject) {
      const viewerPanel = el("div");
      viewerPanel.className = "panel";
      viewerPanel.appendChild(el("h2", undefined, this.irProject.name));
      const viewer = renderProject(this.irProject);
      viewer.style.maxWidth = "960px";
      viewerPanel.appendChild(viewer);
      container.appendChild(viewerPanel);
    }

    // Error display
    if (this.irError) {
      const errPanel = el("div");
      errPanel.className = "panel";
      errPanel.style.borderColor = "var(--danger)";
      errPanel.appendChild(el("p", "err", this.irError));
      container.appendChild(errPanel);
    }

    return container;
  }

  private async loadIrDoc(name: string): Promise<void> {
    this.irError = null;
    const result = await loadIrProject(name);
    if (result.ok && result.project) {
      this.irProject = result.project;
      this.irError = null;
    } else {
      this.irProject = null;
      this.irError = result.error ?? "unknown error";
    }
    if (this.latestState) {
      this.render(this.latestState);
    }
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

}

// --- AI project rendering (chat preview) ---------------------------------

function renderAiNode(node: AiNode): HTMLElement {
  switch (node.kind) {
    case "text": {
      const div = document.createElement("div");
      div.className = "ai-node-text";
      div.textContent = node.content;
      return div;
    }
    case "button": {
      const btn = document.createElement("button");
      btn.className = "ai-node-button";
      btn.textContent = node.label;
      btn.style.background = "var(--accent)";
      btn.style.color = "var(--accent-ink)";
      btn.style.border = "none";
      btn.style.borderRadius = "5px";
      btn.style.padding = "6px 12px";
      btn.style.fontSize = "12px";
      btn.style.cursor = "pointer";
      return btn;
    }
    case "input": {
      const input = document.createElement("input");
      input.className = "ai-node-input";
      input.placeholder = node.placeholder;
      input.style.background = "var(--bg)";
      input.style.border = "1px solid var(--line)";
      input.style.color = "var(--ink)";
      input.style.borderRadius = "5px";
      input.style.padding = "6px 10px";
      input.style.fontSize = "12px";
      input.style.width = "100%";
      return input;
    }
    case "img": {
      const img = document.createElement("img");
      img.className = "ai-node-img";
      img.src = node.src;
      img.alt = node.alt;
      img.style.maxWidth = "100%";
      img.style.display = "block";
      img.style.borderRadius = "4px";
      return img;
    }
    case "stack": {
      const stack = document.createElement("div");
      stack.className = "ai-node-stack";
      stack.style.display = "flex";
      stack.style.flexDirection = "column";
      stack.style.gap = "8px";
      for (const child of node.children) {
        stack.appendChild(renderAiNode(child));
      }
      return stack;
    }
    case "grid": {
      const grid = document.createElement("div");
      grid.className = "ai-node-grid";
      grid.style.display = "grid";
      grid.style.gridTemplateColumns = `repeat(${node.cols}, 1fr)`;
      grid.style.gap = "8px";
      for (const child of node.children) {
        grid.appendChild(renderAiNode(child));
      }
      return grid;
    }
  }
}

function renderAiProject(project: AiProject): HTMLElement {
  const container = document.createElement("div");
  container.className = "ai-project-preview";
  container.style.display = "flex";
  container.style.flexDirection = "column";
  container.style.gap = "8px";
  container.style.padding = "12px";
  for (const node of project.nodes) {
    container.appendChild(renderAiNode(node));
  }
  return container;
}

// --- AI project to IR conversion (for Projects view) ----------------------

function aiNodeToChildEntry(node: AiNode, index: number): ChildEntry {
  const id = node.id || `n${index}`;
  const pos = String.fromCharCode(97 + (index % 26));

  switch (node.kind) {
    case "text":
      return { id, pos, k: { k: "text", content: node.content } };
    case "button":
      return { id, pos, k: { k: "button", label: node.label, act: { a: "set", cell: "", to: { t: "int", v: 0 } } } };
    case "input":
      return { id, pos, k: { k: "input", cell: "", placeholder: node.placeholder } };
    case "img":
      return { id, pos, k: { k: "img", src: node.src, alt: node.alt } };
    case "stack":
      return { id, pos, k: { k: "stack", dir: "v", gap: "within-group", kids: node.children.map((c, i) => aiNodeToChildEntry(c, i)) } };
    case "grid":
      return { id, pos, k: { k: "grid", cols: (String(Math.min(Math.max(node.cols, 2), 6)) as "2" | "3" | "4" | "6"), gap: "within-group", kids: node.children.map((c, i) => aiNodeToChildEntry(c, i)) } };
  }
}

function aiProjectToIrApp(project: AiProject): IrApp {
  const kids = project.nodes.map((node, i) => aiNodeToChildEntry(node, i));
  const root: Node = {
    id: "root",
    k: { k: "stack", dir: "v", gap: "between-groups", kids },
  };
  return { v: 0, cells: [], edges: [], root };
}
