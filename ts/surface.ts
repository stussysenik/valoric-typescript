//! The surface — the product. One flow: describe → generate → see → ship.
//! UI = f(state): one render function of one immutable state.
//! Product Hunt bar: every pixel earns its place.

import type { IrApp } from "./ir.ts";
import { renderIrApp, exportIrAppToHtml } from "./ir-render.ts";
import { generateFromDescription, type GeneratedApp } from "./generate.ts";

type Mode = "idle" | "generating" | "ready";

interface SurfaceState {
  readonly mode: Mode;
  readonly activeProject: GeneratedApp | null;
  readonly error: string | null;
  readonly input: string;
  readonly recentPrompts: ReadonlyArray<string>;
}

const INITIAL_STATE: SurfaceState = {
  mode: "idle",
  activeProject: null,
  error: null,
  input: "",
  recentPrompts: [
    "A todo list with priorities",
    "A restaurant menu",
    "A pricing page with 3 tiers",
    "A photo portfolio",
    "A metrics dashboard",
  ],
};

const EXAMPLE_TEMPLATES = [
  { label: "Todos", desc: "A todo list with add, complete, and delete" },
  { label: "Menu", desc: "A restaurant menu with sections" },
  { label: "Pricing", desc: "A SaaS pricing page with 3 tiers" },
  { label: "Gallery", desc: "A photo gallery with grid layout" },
  { label: "Dashboard", desc: "A metrics dashboard with KPIs" },
  { label: "Feed", desc: "A social feed with posts" },
];

export class Surface {
  private readonly app = document.getElementById("app")!;
  private state: SurfaceState = INITIAL_STATE;
  private latestInput = "";

  mount(): void {
    this.render();
  }

  private setState(next: SurfaceState): void {
    this.state = next;
    this.render();
  }

  private async handleGenerate(description: string): Promise<void> {
    if (!description.trim() || this.state.mode === "generating") return;

    this.setState({ ...this.state, mode: "generating", error: null, input: description });
    this.latestInput = description;

    try {
      const project = await generateFromDescription(description);
      this.setState({
        ...this.state,
        mode: "ready",
        activeProject: project,
        error: null,
        input: description,
      });
    } catch (err) {
      this.setState({
        ...this.state,
        mode: "idle",
        error: err instanceof Error ? err.message : "Generation failed",
        input: description,
      });
    }
  }

  private handleReset(): void {
    this.setState({ ...this.state, mode: "idle", activeProject: null, error: null, input: "" });
    this.latestInput = "";
  }

  private handleShip(app: IrApp, name: string): void {
    const html = exportIrAppToHtml(app);
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.toLowerCase().replace(/\s+/g, "-")}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // --- render -------------------------------------------------------------

  private render(): void {
    this.app.replaceChildren();

    const shell = el("div", "app-shell");
    shell.appendChild(this.renderHeader());

    const main = el("main", "app-main");

    if (this.state.mode === "ready" && this.state.activeProject) {
      main.appendChild(this.renderResult(this.state.activeProject));
    } else if (this.state.mode === "generating") {
      main.appendChild(this.renderGenerating());
    } else {
      main.appendChild(this.renderHero());
      main.appendChild(this.renderExampleTemplates());
    }

    if (this.state.error) {
      main.appendChild(this.renderError(this.state.error));
    }

    shell.appendChild(main);
    shell.appendChild(this.renderFooter());
    this.app.appendChild(shell);
  }

  private renderHeader(): HTMLElement {
    const header = el("header", "app-header");
    const brand = el("div", "app-brand");
    brand.appendChild(el("span", "app-logo", "VALORIC"));
    brand.appendChild(el("span", "app-tagline", "describe it. see it. ship it."));

    const status = el("div", "app-header-status");
    status.appendChild(el("span", "dot"));
    status.appendChild(el("span", undefined, "wasm · local-first"));

    header.appendChild(brand);
    header.appendChild(status);
    return header;
  }

  private renderHero(): HTMLElement {
    const section = el("div", "hero");

    const headline = el("h1", "hero-headline");
    headline.textContent = "Describe your app. See it instantly.";

    const sub = el("p", "hero-sub");
    sub.textContent = "Type what you want to build. Valoric generates a live, editable prototype in your browser — no code, no signup, no wait.";

    // Create bar
    const bar = el("div", "create-bar");
    const input = el("input");
    input.className = "create-input";
    input.placeholder = "A restaurant menu with pizza, pasta, and salads…";
    input.value = this.latestInput;
    input.addEventListener("input", (e) => {
      this.latestInput = (e.target as HTMLInputElement).value;
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && this.latestInput.trim()) {
        void this.handleGenerate(this.latestInput.trim());
      }
    });

    const btn = el("button", "create-btn", "Generate →");
    btn.addEventListener("click", () => {
      if (this.latestInput.trim()) void this.handleGenerate(this.latestInput.trim());
    });

    bar.appendChild(input);
    bar.appendChild(btn);

    // Recent prompts
    if (this.state.recentPrompts.length > 0) {
      const prompts = el("div", "recent-prompts");
      prompts.appendChild(el("span", "recent-label", "Try:"));
      for (const p of this.state.recentPrompts.slice(0, 4)) {
        const chip = el("button", "prompt-chip", p);
        chip.addEventListener("click", () => {
          this.latestInput = p;
          void this.handleGenerate(p);
        });
        prompts.appendChild(chip);
      }
      section.appendChild(prompts);
    }

    section.appendChild(headline);
    section.appendChild(sub);
    section.appendChild(bar);

    return section;
  }

  private renderExampleTemplates(): HTMLElement {
    const section = el("div", "templates-section");
    section.appendChild(el("h2", "section-title", "Or start from a template"));

    const grid = el("div", "template-grid");
    for (const t of EXAMPLE_TEMPLATES) {
      const card = el("div", "template-card");
      card.appendChild(el("span", "template-card-label", t.label));
      card.appendChild(el("span", "template-card-desc", t.desc));
      card.addEventListener("click", () => {
        void this.handleGenerate(t.desc);
      });
      grid.appendChild(card);
    }
    section.appendChild(grid);

    return section;
  }

  private renderGenerating(): HTMLElement {
    const box = el("div", "generating");
    const spinner = el("div", "spinner");
    box.appendChild(spinner);
    box.appendChild(el("p", "generating-text", "Generating your app…"));
    box.appendChild(el("p", "generating-sub", this.latestInput));
    return box;
  }

  private renderResult(project: GeneratedApp): HTMLElement {
    const section = el("div", "result-section");

    // Toolbar
    const toolbar = el("div", "result-toolbar");
    toolbar.appendChild(el("span", "result-name", project.name));
    toolbar.appendChild(el("span", "result-template", project.template));

    const actions = el("div", "result-actions");
    const editBtn = el("button", "btn-secondary", "↺ Regenerate");
    editBtn.addEventListener("click", () => {
      if (this.latestInput) void this.handleGenerate(this.latestInput);
    });
    const shipBtn = el("button", "create-btn", "↓ Ship HTML");
    shipBtn.style.padding = "6px 14px";
    shipBtn.style.fontSize = "12px";
    shipBtn.addEventListener("click", () => {
      this.handleShip(project.app, project.name);
    });
    const resetBtn = el("button", "btn-ghost", "← New");
    resetBtn.addEventListener("click", () => this.handleReset());

    actions.appendChild(editBtn);
    actions.appendChild(shipBtn);
    actions.appendChild(resetBtn);
    toolbar.appendChild(actions);
    section.appendChild(toolbar);

    // Prototype card
    const card = el("div", "prototype-card");
    const irDom = renderIrApp(project.app);
    card.appendChild(irDom);
    section.appendChild(card);

    return section;
  }

  private renderError(msg: string): HTMLElement {
    const box = el("div", "error-box");
    box.textContent = msg;
    return box;
  }

  private renderFooter(): HTMLElement {
    const footer = el("footer", "app-footer");
    footer.appendChild(el("span", undefined, "Built on Valoric"));
    footer.appendChild(el("span", undefined, "local-first"));
    footer.appendChild(el("span", undefined, "deterministic"));
    footer.appendChild(el("span", undefined, "wasm kernel"));
    return footer;
  }
}

// --- dom helper -----------------------------------------------------------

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
