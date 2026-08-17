//! The surface — a pure function of AppState, re-run on every change.
//! One product: describe → see a visual prototype → switch templates.
//! UI = f(state): one render, no component-local model.

import type { AppState } from "./store.ts";
import { Store } from "./store.ts";
import { loadIrProject, renderProject, CORPUS_DOCS } from "./ir-project.ts";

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

const DEMO_TEMPLATE = "todos";

const TEMPLATE_LABELS: Array<{ label: string; doc: string }> = [
  { label: "Todos", doc: "todos" },
  { label: "Gallery", doc: "gallery" },
  { label: "Pricing", doc: "split" },
  { label: "Menu", doc: "menu" },
  { label: "Queue", doc: "queue" },
  { label: "Tracker", doc: "tracker" },
  { label: "Studio", doc: "studio" },
  { label: "Feed", doc: "feed" },
];

export class Surface {
  private readonly app = document.getElementById("app")!;
  private irProject: { name: string; app: import("./ir.ts").IrApp } | null = null;
  private latestState: AppState | null = null;
  private activeTemplate = DEMO_TEMPLATE;
  private describeInput = "";

  constructor(private readonly store: Store) {}

  mount(): void {
    this.store.subscribe((state) => this.render(state));
    // Auto-load the demo template on first paint.
    void this.loadTemplate(DEMO_TEMPLATE);
  }

  private async loadTemplate(name: string): Promise<void> {
    this.activeTemplate = name;
    const result = await loadIrProject(name);
    if (result.ok && result.project) {
      this.irProject = result.project;
    } else {
      this.irProject = null;
    }
    if (this.latestState) this.render(this.latestState);
  }

  private async handleCreate(description: string): Promise<void> {
    const lower = description.toLowerCase();
    let doc = DEMO_TEMPLATE;
    if (lower.includes("gallery") || lower.includes("image") || lower.includes("photo")) doc = "gallery";
    else if (lower.includes("price") || lower.includes("pricing") || lower.includes("plan")) doc = "split";
    else if (lower.includes("menu") || lower.includes("restaurant") || lower.includes("food")) doc = "menu";
    else if (lower.includes("queue") || lower.includes("wait") || lower.includes("line")) doc = "queue";
    else if (lower.includes("track") || lower.includes("dashboard") || lower.includes("metric")) doc = "tracker";
    else if (lower.includes("studio") || lower.includes("portfolio") || lower.includes("creative")) doc = "studio";
    else if (lower.includes("feed") || lower.includes("social") || lower.includes("post")) doc = "feed";
    else if (lower.includes("stock") || lower.includes("finance") || lower.includes("chart")) doc = "stock";
    else if (lower.includes("todo") || lower.includes("task") || lower.includes("list")) doc = "todos";
    await this.loadTemplate(doc);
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

    const shell = el("div", "app-shell");
    shell.appendChild(this.renderHeader(state));
    shell.appendChild(this.renderMain(state));
    shell.appendChild(this.renderFooter());
    this.app.appendChild(shell);
  }

  private renderHeader(state: AppState): HTMLElement {
    const header = el("header", "app-header");
    const brand = el("div", "app-brand");
    brand.appendChild(el("span", "app-logo", "VALORIC"));
    brand.appendChild(el("span", "app-tagline", "describe it. see it. ship it."));

    const status = el("div", "app-header-status");
    status.appendChild(el("span", "dot"));
    status.appendChild(el("span", undefined, `${state.branch.length} commits · wasm`));

    header.appendChild(brand);
    header.appendChild(status);
    return header;
  }

  private renderMain(_state: AppState): HTMLElement {
    const main = el("main", "app-main");

    // Template selector pills
    const bar = el("div", "template-bar");
    bar.appendChild(el("span", "template-label", "Prototype"));
    for (const t of TEMPLATE_LABELS) {
      const pill = el("button", "template-pill" + (t.doc === this.activeTemplate ? " active" : ""), t.label);
      pill.addEventListener("click", () => void this.loadTemplate(t.doc));
      bar.appendChild(pill);
    }
    main.appendChild(bar);

    // Prototype viewer card
    const card = el("div", "prototype-card");
    if (this.irProject) {
      card.appendChild(renderProject(this.irProject));
    } else {
      card.appendChild(el("div", "loading", "loading prototype…"));
    }
    main.appendChild(card);

    // Create bar
    const create = el("div", "create-section");
    const input = el("input");
    input.className = "create-input";
    input.placeholder = "Describe what you want to build…";
    input.value = this.describeInput;
    input.addEventListener("input", (e) => this.describeInput = (e.target as HTMLInputElement).value);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && this.describeInput.trim()) {
        void this.handleCreate(this.describeInput.trim());
      }
    });
    const btn = el("button", "create-btn", "Generate →");
    btn.addEventListener("click", () => {
      if (this.describeInput.trim()) void this.handleCreate(this.describeInput.trim());
    });
    create.appendChild(input);
    create.appendChild(btn);
    main.appendChild(create);

    return main;
  }

  private renderFooter(): HTMLElement {
    const footer = el("footer", "app-footer");
    footer.appendChild(el("span", undefined, "Built on Valoric"));
    footer.appendChild(el("span", undefined, "local-first"));
    footer.appendChild(el("span", undefined, "deterministic"));
    footer.appendChild(el("span", undefined, `${CORPUS_DOCS.length} templates`));
    return footer;
  }
}
