//! IR → Svelte 5 emitter. Pure function: IrApp → { svelte, css }.
//! Cells are $state runes, derived cells are $derived, actions are functions.
//! Reference: ~/Desktop/valoric/kernel/emit/targets/Svelte.hx (canonical Haxe target).

import type {
  IrApp, NodeKind, ChildEntry, IrStyle, Role, Val, Expr, SpaceRank,
} from "../ir.ts";

export interface SvelteOutput {
  readonly svelte: string;
  readonly css: string;
}

const SPACE_VAR: Readonly<Record<SpaceRank, string>> = {
  micro: "var(--space-micro)",
  inline: "var(--space-inline)",
  "within-group": "var(--space-within-group)",
  "group-pad": "var(--space-group-pad)",
  "between-groups": "var(--space-between-groups)",
  "between-sections": "var(--space-between-sections)",
  page: "var(--space-page)",
};

// --- expression emission ---------------------------------------------------

function emitVal(v: Val): string {
  switch (v.t) {
    case "int": return String(v.v);
    case "str": return `"${escapeStr(v.v)}"`;
    case "bool": return v.v ? "true" : "false";
    case "list": return `[${v.items.map(emitVal).join(", ")}]`;
    case "rec": {
      const fields = Object.entries(v.fields).map(([k, val]) => `${k}: ${emitVal(val)}`);
      return `{${fields.join(", ")}}`;
    }
  }
}

function emitExpr(e: Expr): string {
  switch (e.t) {
    case "lit": return emitVal(e.v);
    case "cell": return e.c;
    case "field": return `row.${e.name}`;
    case "bin": return `(${emitExpr(e.l)} ${e.op} ${emitExpr(e.r)})`;
    case "fn": return `(${e.f}(${emitExpr(e.of)}))`;
  }
}

function escapeStr(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

// --- action emission -------------------------------------------------------

function emitAction(body: string[], action: string, args: string[]): void {
  body.push(`${action}(${args.join(", ")});`);
}

// --- style → CSS custom properties ----------------------------------------

function emitStyle(style: IrStyle | undefined): string {
  if (!style) return "";
  const parts: string[] = [];
  if (style.bg) parts.push(`background:var(--${style.bg})`);
  if (style.fg) parts.push(`color:var(--${style.fg})`);
  if (style.align) parts.push(`text-align:${style.align}`);
  if (style.family) parts.push(`font-family:var(--font-${style.family})`);
  if (style.weight) parts.push(`font-weight:var(--weight-${style.weight})`);
  if (style.track) parts.push(`letter-spacing:var(--track-${style.track})`);
  if (style.pad) parts.push(`padding:${SPACE_VAR[style.pad]}`);
  if (style.radius) parts.push(`border-radius:var(--radius-${style.radius})`);
  return parts.length > 0 ? ` style="${parts.join(";")}"` : "";
}

function roleTag(role: Role | undefined): string {
  switch (role) {
    case "head": return "h1";
    case "sub": return "h2";
    case "body": return "p";
    case "note": return "p";
    default: return "span";
  }
}

// --- node emission ---------------------------------------------------------

function emitIrNode(
  app: IrApp,
  node: NodeKind,
  out: string[],
  actions: string[],
  indent: string,
  style?: IrStyle,
  role?: Role,
): void {
  const pad = (s: string) => `${indent}${s}`;

  switch (node.k) {
    case "stack": {
      const dir = node.dir === "h" ? "row;flex-wrap:wrap" : "column";
      const gap = SPACE_VAR[node.gap];
      out.push(pad(`<div${emitStyle(undefined)} style="display:flex;flex-direction:${dir};gap:${gap}">`));
      const kids = [...node.kids].toSorted((a, b) => a.pos.localeCompare(b.pos));
      for (const kid of kids) emitChild(app, kid, out, actions, indent + "  ");
      out.push(pad("</div>"));
      break;
    }

    case "grid": {
      const cols = { "2": 2, "3": 3, "4": 4, "6": 6 }[node.cols];
      const gap = SPACE_VAR[node.gap];
      out.push(
        pad(`<div style="display:grid;grid-template-columns:repeat(${cols},minmax(0,1fr));gap:${gap}">`),
      );
      const kids = [...node.kids].toSorted((a, b) => a.pos.localeCompare(b.pos));
      for (const kid of kids) emitChild(app, kid, out, actions, indent + "  ");
      out.push(pad("</div>"));
      break;
    }

    case "text": {
      const tag = roleTag(role);
      const styled = emitStyle(style);
      out.push(pad(`<${tag}${styled}>${escapeHtml(node.content)}</${tag}>`));
      break;
    }

    case "button": {
      const styled = emitStyle(style);
      const handler = `handle_${node.label.replace(/[^a-z0-9]/gi, "_")}`;
      emitHandler(actions, handler, node.act, app);
      out.push(pad(`<button type="button" onclick={${handler}}${styled}>${escapeHtml(node.label)}</button>`));
      break;
    }

    case "input": {
      const styled = emitStyle(style);
      out.push(pad(`<input bind:value={${node.cell}} placeholder="${escapeHtml(node.placeholder)}"${styled} />`));
      break;
    }

    case "each": {
      const styled = emitStyle(style);
      out.push(pad(`<div${styled}>`));
      out.push(pad(`  {#each ${node.src} as row (row.key)}`));
      if (node.kids.length > 0) {
        const kid = node.kids[0]!;
        out.push(pad("    <div>"));
        emitIrNode(app, kid.k, out, actions, indent + "      ", kid.style, kid.role);
        out.push(pad("    </div>"));
      }
      out.push(pad(`  {/each}`));
      out.push(pad("</div>"));
      break;
    }

    case "img": {
      const styled = emitStyle(style);
      out.push(pad(`<img src="${escapeHtml(node.src)}" alt="${escapeHtml(node.alt)}"${styled} />`));
      break;
    }

    case "screen": {
      const styled = emitStyle(style);
      out.push(pad(`<div${styled}>`));
      const kids = [...node.kids].toSorted((a, b) => a.pos.localeCompare(b.pos));
      for (const kid of kids) {
        const name = kid.id.replace(/[^a-z0-9]/gi, "_");
        out.push(pad(`  {#if ${node.at} === "${name}"}`));
        emitIrNode(app, kid.k, out, actions, indent + "    ", kid.style, kid.role);
        out.push(pad(`  {/if}`));
      }
      out.push(pad("</div>"));
      break;
    }

    case "checkout": {
      const styled = emitStyle(style);
      out.push(
        pad(`<button type="button" onclick={() => checkout("${escapeHtml(node.label)}")}${styled}>${escapeHtml(node.label)}</button>`),
      );
      break;
    }
  }
}

function emitChild(
  app: IrApp,
  child: ChildEntry,
  out: string[],
  actions: string[],
  indent: string,
): void {
  out.push(`${indent}<div data-id="${child.id}">`);
  emitIrNode(app, child.k, out, actions, indent + "  ", child.style, child.role);
  out.push(`${indent}</div>`);
}

function emitHandler(actions: string[], name: string, act: import("../ir.ts").ActionData, _app: IrApp): void {
  const body: string[] = [];
  switch (act.a) {
    case "set":
      emitAction(body, act.cell, [emitVal(act.to)]);
      break;
    case "incr":
      body.push(`${act.cell}++;`);
      break;
    case "toggle":
      body.push(`// toggle ${act.path.root}`);
      break;
    case "patch":
      body.push(`// patch ${act.path.root}`);
      break;
    case "drop":
      body.push(`// drop from ${act.list}`);
      break;
    case "append":
      body.push(`// append to ${act.list}`);
      break;
    case "move":
      body.push(`// move ${act.from} → ${act.to}`);
      break;
  }
  actions.push(`function ${name}() {\n${body.map((b) => `  ${b}`).join("\n")}\n}`);
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// --- top-level assembly ----------------------------------------------------

export function emitSvelte(app: IrApp): SvelteOutput {
  const states: string[] = [];
  const derives: string[] = [];

  // Emit cell declarations.
  for (const cell of app.cells) {
    if (cell.from) {
      derives.push(`let ${cell.id} = $derived(${emitExpr(cell.from)});`);
    } else {
      const init = cell.init ? emitVal(cell.init) : "0";
      states.push(`let ${cell.id} = $state(${init});`);
    }
  }

  // Emit the template.
  const template: string[] = [];
  const actions: string[] = [];
  emitIrNode(app, app.root.k, template, actions, "", app.root.style, app.root.role);

  // Assemble <script> block.
  const scriptParts: string[] = [];
  for (const s of states) scriptParts.push(`  ${s}`);
  for (const d of derives) scriptParts.push(`  ${d}`);
  if (states.length + derives.length > 0 && actions.length > 0) scriptParts.push("");
  for (const a of actions) scriptParts.push(a.split("\n").map((l) => `  ${l}`).join("\n"));

  const script = scriptParts.length > 0
    ? `<script>\n${scriptParts.join("\n")}\n</script>\n\n`
    : "";

  const svelte = `${script}${template.join("\n")}\n`;

  // Minimal CSS custom properties (token-only, no literals).
  const css = `:root{--space-micro:2px;--space-inline:4px;--space-within-group:8px;`
    + `--space-group-pad:12px;--space-between-groups:16px;`
    + `--space-between-sections:24px;--space-page:32px;}`
    + `button{cursor:pointer;}img{max-width:100%;display:block;}`;

  return { svelte, css };
}
