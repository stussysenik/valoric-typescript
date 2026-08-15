//! IR visual renderer. Walks an IrApp tree and emits DOM. stack→flex,
//! grid→CSS grid, text→semantic text, button→button, input→input, each→list,
//! img→img, screen→page. Style and role are applied from the containing
//! Node/ChildEntry, not from the NodeKind (the kind says what to render;
//! the container says how to style it).

import type { IrApp, NodeKind, ChildEntry, IrStyle, Role } from "./ir.ts";

// --- design system tokens -------------------------------------------------

const STEP_PX: Record<string, number> = {
  "_1": 9, "0": 11, "1": 13, "2": 15, "3": 20, "4": 28, "5": 36,
  "6": 48, "7": 64, "mono0": 13, "mono_1": 11,
};

const RADIUS: Record<string, string> = {
  "s": "4px", "m": "6px", "l": "8px", "full": "9999px",
};

const SPACE_PX: Record<string, string> = {
  "micro": "2px", "inline": "4px", "within-group": "8px",
  "group-pad": "12px", "between-groups": "16px",
  "between-sections": "24px", "page": "32px",
};

// --- color map ------------------------------------------------------------

function mapColor(name: string): string {
  const cssVar = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`);
  if (cssVar) return cssVar.trim();
  const COLORS: Record<string, string> = {
    "paper-0": "#ffffff", "paper-10": "#f5f5f5", "paper-20": "#e8e8e8", "paper-30": "#d0d0d0",
    "ink-100": "#0c0d10", "ink-70": "#5a5b60", "ink-50": "#8b8c94", "ink-30": "#b0b1b8",
    "blue-70": "#2563eb", "blue-60": "#3b82f6", "blue-80": "#1d4ed8",
    "red-60": "#dc2626", "red-40": "#f87171",
    "green-60": "#16a34a", "amber-60": "#d97706", "amber-20": "#fde68a",
  };
  return COLORS[name] ?? name;
}

// --- style application ----------------------------------------------------

function applyStyle(el: HTMLElement, style: IrStyle | undefined, gap?: string): void {
  if (!style && !gap) return;
  const s = style ?? {};

  if (s.bg) el.style.background = mapColor(s.bg);
  if (s.fg) el.style.color = mapColor(s.fg);
  if (s.align) el.style.textAlign = s.align;
  if (s.family) el.style.fontFamily = s.family === "serif" ? "Georgia, serif" : s.family === "mono" ? "ui-monospace, monospace" : "system-ui, sans-serif";
  if (s.weight) el.style.fontWeight = s.weight === "light" ? "300" : s.weight === "med" ? "500" : "700";
  if (s.step) el.style.fontSize = `${STEP_PX[s.step] ?? 13}px`;
  if (s.track) el.style.letterSpacing = s.track === "tight" ? "-0.02em" : "0.08em";
  if (s.measure) {
    switch (s.measure) {
      case "text": el.style.maxWidth = "640px"; break;
      case "narrow": el.style.maxWidth = "480px"; break;
      case "wide": el.style.maxWidth = "960px"; break;
      case "full": el.style.maxWidth = "100%"; break;
    }
  }
  if (s.pad) el.style.padding = SPACE_PX[s.pad] ?? "8px";
  if (s.radius) el.style.borderRadius = RADIUS[s.radius] ?? s.radius;
  if (s.shadow) el.style.boxShadow = "0 2px 8px rgba(0,0,0,0.15)";
  if (s.border) el.style.border = `1px solid ${mapColor(s.border.p)}`;
  if (s.motion) el.style.transition = "all 0.15s ease";
  if (gap) el.style.gap = SPACE_PX[gap] ?? gap;
}

function roleClass(role: Role | undefined): string {
  if (!role || role === "none") return "";
  return `ir-role-${role}`;
}

// --- node renderer --------------------------------------------------------

export function renderIrNode(
  app: IrApp,
  node: NodeKind,
  path: string,
  style?: IrStyle,
  role?: Role,
): HTMLElement {
  const el = document.createElement("div");
  el.className = `ir-node ${roleClass(role)}`;
  el.dataset.path = path;

  switch (node.k) {
    case "stack":
      el.className += " ir-stack";
      el.style.display = "flex";
      el.style.flexDirection = node.dir === "h" ? "row" : "column";
      applyStyle(el, style, node.gap);
      node.kids.sort((a, b) => a.pos.localeCompare(b.pos));
      for (const kid of node.kids) {
        el.appendChild(renderChildEntry(app, kid, `${path}/${kid.id}`));
      }
      break;

    case "grid":
      el.className += " ir-grid";
      el.style.display = "grid";
      el.style.gridTemplateColumns = `repeat(${node.cols}, 1fr)`;
      applyStyle(el, style, node.gap);
      node.kids.sort((a, b) => a.pos.localeCompare(b.pos));
      for (const kid of node.kids) {
        el.appendChild(renderChildEntry(app, kid, `${path}/${kid.id}`));
      }
      break;

    case "text":
      el.className += " ir-text";
      el.textContent = node.content;
      applyStyle(el, style);
      break;

    case "button": {
      el.className += " ir-button";
      const btn = document.createElement("button");
      btn.textContent = node.label;
      btn.className = "ir-btn";
      applyStyle(btn, style);
      btn.addEventListener("click", () => {
        console.log("[IR] button click:", node.label, node.act);
      });
      el.appendChild(btn);
      break;
    }

    case "input": {
      el.className += " ir-input";
      const input = document.createElement("input");
      input.placeholder = node.placeholder;
      input.className = "ir-input-field";
      applyStyle(input, style);
      el.appendChild(input);
      break;
    }

    case "each":
      el.className += " ir-each";
      el.style.display = "flex";
      el.style.flexDirection = "column";
      applyStyle(el, style);
      // For MVP: render template once (full each needs cell data)
      if (node.kids.length > 0) {
        el.appendChild(renderChildEntry(app, node.kids[0]!, `${path}/item`));
      }
      break;

    case "img": {
      el.className += " ir-img";
      const img = document.createElement("img");
      img.src = node.src;
      img.alt = node.alt;
      img.style.maxWidth = "100%";
      img.style.display = "block";
      applyStyle(img, style);
      el.appendChild(img);
      break;
    }

    case "screen":
      el.className += " ir-screen";
      el.style.display = "flex";
      el.style.flexDirection = "column";
      applyStyle(el, style);
      // Render first screen for MVP (routing needs cell data)
      node.kids.sort((a, b) => a.pos.localeCompare(b.pos));
      if (node.kids.length > 0) {
        el.appendChild(renderChildEntry(app, node.kids[0]!, `${path}/${node.kids[0]!.id}`));
      }
      break;

    case "checkout":
      el.className += " ir-checkout";
      const coBtn = document.createElement("button");
      coBtn.textContent = node.label;
      coBtn.className = "ir-btn ir-checkout-btn";
      applyStyle(coBtn, style);
      el.appendChild(coBtn);
      break;
  }

  return el;
}

function renderChildEntry(app: IrApp, child: ChildEntry, path: string): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = `ir-child ${roleClass(child.role)}`;
  wrapper.dataset.id = child.id;
  wrapper.dataset.pos = child.pos;

  const inner = renderIrNode(app, child.k, path, child.style, child.role);
  inner.className += ` ir-${child.k.k}`;

  wrapper.appendChild(inner);
  return wrapper;
}

// --- top-level render -----------------------------------------------------

export function renderIrApp(app: IrApp): HTMLElement {
  const container = document.createElement("div");
  container.className = "ir-app";
  container.style.padding = "16px";

  const root = renderIrNode(app, app.root.k, "/root", app.root.style, app.root.role);
  container.appendChild(root);
  return container;
}

// --- SSR support ----------------------------------------------------------

export function renderIrAppToString(app: IrApp): string {
  const title = findFirstText(app.root.k);
  return `<!doctype html><html><head><meta charset="utf-8"><title>${title ?? "Valoric"}</title></head><body><div id="app"><h1>${title ?? ""}</h1></div></body></html>`;
}

function findFirstText(node: NodeKind): string | null {
  switch (node.k) {
    case "text":
      return node.content || null;
    case "stack":
    case "grid":
    case "each":
    case "screen":
      for (const kid of node.kids) {
        const t = findFirstText(kid.k);
        if (t) return t;
      }
      return null;
    default:
      return null;
  }
}
