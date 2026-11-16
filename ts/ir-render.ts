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
      node.kids.toSorted((a, b) => a.pos.localeCompare(b.pos));
      for (const kid of node.kids) {
        el.appendChild(renderChildEntry(app, kid, `${path}/${kid.id}`));
      }
      break;

    case "grid":
      el.className += " ir-grid";
      el.style.display = "grid";
      el.style.gridTemplateColumns = `repeat(${node.cols}, 1fr)`;
      applyStyle(el, style, node.gap);
      node.kids.toSorted((a, b) => a.pos.localeCompare(b.pos));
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
      node.kids.toSorted((a, b) => a.pos.localeCompare(b.pos));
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

// --- standalone HTML export (the "Ship" feature) -------------------------

const SHIP_CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f8f9fa; color: #1a1a1a; font-size: 14px; line-height: 1.5; }
.ir-app { max-width: 960px; margin: 0 auto; padding: 32px 24px; }
.ir-node { box-sizing: border-box; }
.ir-stack { display: flex; }
.ir-grid { display: grid; }
.ir-text { line-height: 1.5; }
.ir-role-head { font-weight: 700; letter-spacing: -0.01em; font-size: 28px; }
.ir-role-sub { font-weight: 600; letter-spacing: 0.02em; font-size: 20px; }
.ir-role-body { line-height: 1.6; font-size: 14px; color: #444; }
.ir-role-note { font-size: 12px; color: #888; }
.ir-role-val { font-family: ui-monospace, monospace; font-weight: 600; }
.ir-role-item { border: 1px solid #e0e0e0; border-radius: 8px; padding: 16px; background: #fff; margin-bottom: 8px; }
.ir-role-nav { flex: 1; }
.ir-button .ir-btn, .ir-btn { background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 8px 16px; font-size: 13px; font-weight: 600; cursor: pointer; margin: 4px; }
.ir-button .ir-btn:hover, .ir-btn:hover { filter: brightness(1.1); }
.ir-input input, .ir-input-field { background: #fff; border: 1px solid #d0d0d0; color: #1a1a1a; border-radius: 6px; padding: 8px 12px; font-size: 14px; width: 100%; }
.ir-checkout .ir-checkout-btn { background: #16a34a; color: #fff; border: none; border-radius: 6px; padding: 10px 20px; font-size: 14px; font-weight: 600; cursor: pointer; }
.ir-img img { max-width: 100%; height: auto; display: block; border-radius: 8px; }
.ir-each { display: flex; flex-direction: column; }
.ir-screen { display: flex; flex-direction: column; }
.ir-child { margin-bottom: 4px; }
`;

function renderNodeToHtml(app: IrApp, node: NodeKind, path: string, style?: IrStyle, role?: Role): string {
  const classes = ["ir-node", role ? `ir-role-${role}` : ""].filter(Boolean).join(" ");
  const styleAttr = styleToCss(style);
  const styleStr = styleAttr ? ` style="${styleAttr}"` : "";

  switch (node.k) {
    case "stack": {
      const dir = node.dir === "h" ? "row" : "column";
      const gap = SPACE_PX[node.gap] ?? "8px";
      const kids = [...node.kids].toSorted((a, b) => a.pos.localeCompare(b.pos));
      const inner = kids.map((k) => renderChildToHtml(app, k, `${path}/${k.id}`)).join("");
      return `<div class="${classes} ir-stack" style="flex-direction:${dir};gap:${gap}${styleAttr}">${inner}</div>`;
    }
    case "grid": {
      const cols = node.cols;
      const gap = SPACE_PX[node.gap] ?? "8px";
      const kids = [...node.kids].toSorted((a, b) => a.pos.localeCompare(b.pos));
      const inner = kids.map((k) => renderChildToHtml(app, k, `${path}/${k.id}`)).join("");
      return `<div class="${classes} ir-grid" style="grid-template-columns:repeat(${cols},1fr);gap:${gap}${styleAttr}">${inner}</div>`;
    }
    case "text":
      return `<div class="${classes} ir-text"${styleStr}>${escapeHtml(node.content)}</div>`;
    case "button":
      return `<div class="${classes} ir-button"${styleStr}><button class="ir-btn">${escapeHtml(node.label)}</button></div>`;
    case "input":
      return `<div class="${classes} ir-input"${styleStr}><input class="ir-input-field" placeholder="${escapeHtml(node.placeholder)}" /></div>`;
    case "each": {
      const inner = node.kids.length > 0 ? renderChildToHtml(app, node.kids[0]!, `${path}/item`) : "";
      return `<div class="${classes} ir-each"${styleStr}>${inner}</div>`;
    }
    case "img":
      return `<div class="${classes} ir-img"${styleStr}><img src="${escapeHtml(node.src)}" alt="${escapeHtml(node.alt)}" /></div>`;
    case "screen": {
      const kids = [...node.kids].toSorted((a, b) => a.pos.localeCompare(b.pos));
      const inner = kids.map((k) => renderChildToHtml(app, k, `${path}/${k.id}`)).join("");
      return `<div class="${classes} ir-screen"${styleStr}>${inner}</div>`;
    }
    case "checkout":
      return `<div class="${classes} ir-checkout"${styleStr}><button class="ir-checkout-btn">${escapeHtml(node.label)}</button></div>`;
  }
}

function renderChildToHtml(app: IrApp, child: ChildEntry, path: string): string {
  const classes = ["ir-child", child.role ? `ir-role-${child.role}` : ""].filter(Boolean).join(" ");
  const inner = renderNodeToHtml(app, child.k, path, child.style, child.role);
  return `<div class="${classes} ir-${child.k.k}">${inner}</div>`;
}

function styleToCss(style: IrStyle | undefined): string {
  if (!style) return "";
  const parts: string[] = [];
  if (style.fg) parts.push(`color:${mapColor(style.fg)}`);
  if (style.align) parts.push(`text-align:${style.align}`);
  if (style.weight) parts.push(`font-weight:${style.weight === "light" ? "300" : style.weight === "med" ? "500" : "700"}`);
  if (style.pad) parts.push(`padding:${SPACE_PX[style.pad] ?? "8px"}`);
  if (style.radius) parts.push(`border-radius:${RADIUS[style.radius] ?? style.radius}`);
  if (style.bg) parts.push(`background:${mapColor(style.bg)}`);
  if (style.step) parts.push(`font-size:${STEP_PX[style.step] ?? 13}px`);
  return parts.length > 0 ? `;${parts.join(";")}` : "";
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Export an IR app as a standalone HTML file — the "Ship" feature. */
export function exportIrAppToHtml(app: IrApp): string {
  const title = findFirstText(app.root.k) ?? "Valoric Export";
  const body = renderNodeToHtml(app, app.root.k, "/root", app.root.style, app.root.role);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
<style>${SHIP_CSS}</style>
</head>
<body>
<div class="ir-app">${body}</div>
</body>
</html>`;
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
