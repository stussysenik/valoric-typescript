import type { State } from '../../index.ts';
import type { ReactSourceFile } from './model.ts';
import { toApp } from '../../ir/toApp.ts';
import type { App, ChildEntry, Node } from '../../ir/toApp.ts';

const STYLE_KEYS = ['left', 'top', 'width', 'height', 'x', 'y', 'w', 'h'] as const;

/**
 * Wires and motions are document data like everything else, so the emitted app carries
 * them: an active `wire:<from>-><to>` node becomes `data-wire` on its target, and an
 * active `motion:<target>` node becomes `data-motion="start,end,duration"` on its
 * target. Every node carries `data-path` — the document identity survives the emit.
 *
 * The wire verb goes live (rung-02): a node that is the *from* endpoint of an active
 * wire carries a click binding backed by the rung's runtime module (`wireClick`), and
 * a node a display expression refs (`expr/` root, kind 1) renders the runtime readback
 * of that expression (`readExpr`). Both import the runtime deterministically; identical
 * state emits identical bytes.
 */
interface Projections {
  readonly wires: ReadonlyMap<string, readonly string[]>;
  readonly motions: ReadonlyMap<string, readonly string[]>;
  /** Nodes an active wire leaves — the clickable set. */
  readonly clicks: ReadonlySet<string>;
  /** Emitted node -> the display expression that renders its value. */
  readonly displays: ReadonlyMap<string, string>;
  /** Emitted node -> decoded text content. */
  readonly texts: ReadonlyMap<string, string>;
  /** Emitted node -> layout constraints (render-time, not canonical IR). */
  readonly layouts: ReadonlyMap<string, Readonly<Record<string, number>>>;
}

/** Decode a content path's text; malformed escapes render nothing (sweep-13 FINDING 2). */
function decodeContentText(p: string, slash: number): string | null {
  try {
    return decodeURIComponent(p.slice(slash + 1));
  } catch {
    return null;
  }
}

function collectProjections(state: State): Projections {
  const wires = new Map<string, string[]>();
  const motions = new Map<string, string[]>();
  const clicks = new Set<string>();
  const texts = new Map<string, string>();
  for (const p of Object.keys(state).toSorted()) {
    if (p.startsWith('content:')) {
      const slash = p.lastIndexOf('/');
      if (slash > 8) {
        const nodePath = p.slice(8, slash);
        const text = decodeContentText(p, slash);
        if (text !== null) texts.set(nodePath, text);
      }
      continue;
    }
    const fields = state[p]!;
    if (fields['active'] !== 1) continue;
    if (p.startsWith('wire:')) {
      const body = p.slice(5);
      const parts = body.split('->');
      if (parts.length < 2) continue;
      const to = parts[1]!;
      // Convert field path to node path (remove the .field suffix)
      const toNode = to.includes('.') ? to.split('.').slice(0, -1).join('.') : to;
      const list = wires.get(toNode) ?? [];
      list.push(`${parts[0]}->${parts[1]}`);
      wires.set(toNode, list);
      // The from endpoint is the clickable node (rung-02: wire-verb clicks)
      const from = parts[0]!;
      const fromNode = from.includes('.') ? from.split('.').slice(0, -1).join('.') : from;
      clicks.add(fromNode);
    } else if (p.startsWith('motion:')) {
      const start = fields['start'];
      const end = fields['end'];
      const duration = fields['duration'];
      if (typeof start !== 'number' || typeof end !== 'number' || typeof duration !== 'number') continue;
      const target = p.slice(7);
      // Convert field path to node path
      const targetNode = target.includes('.') ? target.split('.').slice(0, -1).join('.') : target;
      const list = motions.get(targetNode) ?? [];
      list.push(`start:${start},end:${end},duration:${duration}`);
      motions.set(targetNode, list);
    }
  }
  // Layout constraints: `layout:<path>` carries render-time box constraints
  // the canonical IR does not model (SR-3) — collected here so the App-based
  // emitter can re-apply them without reading State.
  const layouts = new Map<string, Readonly<Record<string, number>>>();
  for (const p of Object.keys(state).toSorted()) {
    if (!p.startsWith('layout:')) continue;
    layouts.set(p.slice(7), state[p]!);
  }
  // Display expressions: a root `expr/` Ref node maps its target node to the
  // expression path the emitted app renders through the runtime readback.
  const displays = new Map<string, string>();
  for (const p of Object.keys(state).toSorted()) {
    const fields = state[p]!;
    if (!p.startsWith('expr/') || fields['kind'] !== 1) continue;
    const lastSeg = p.slice(p.lastIndexOf('/') + 1);
    if (/^\d+$/.test(lastSeg)) continue; // a Call child slot, not a root
    for (const key of Object.keys(fields).toSorted()) {
      if (!key.startsWith('target:')) continue;
      const target = key.slice(7);
      const dot = target.lastIndexOf('.');
      if (dot <= 0) continue;
      displays.set(target.slice(0, dot), p);
    }
  }
  return { wires, motions, clicks, displays, texts, layouts };
}

function componentName(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((part) => (part.match(/^\d+$/) ? `Node${part}` : part))
    .map((part) => part.replace(/[^a-zA-Z0-9]+/g, ' '))
    .flatMap((part) => part.trim().split(/\s+/))
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase() + part.slice(1))
    .join('');
}

function filePath(path: string): string {
  return `${path}.jsx`;
}

function posixDirname(path: string): string {
  const parts = path.split('/').filter(Boolean);
  if (parts.length <= 1) return '.';
  return parts.slice(0, -1).join('/');
}

function posixRelative(from: string, to: string): string {
  const fromParts = from === '.' ? [] : from.split('/').filter(Boolean);
  const toParts = to.split('/').filter(Boolean);
  let same = 0;
  while (same < fromParts.length && same < toParts.length && fromParts[same] === toParts[same]) {
    same++;
  }
  const up = fromParts.length - same;
  const relParts = Array(up).fill('..').concat(toParts.slice(same));
  return relParts.join('/');
}

function importPath(fromPath: string, toPath: string): string {
  const rel = posixRelative(posixDirname(fromPath), toPath);
  return rel.startsWith('.') ? rel : `./${rel}`;
}

function dataLiteral(path: string, projections: Projections): string {
  const parts = [`data-path="${path}"`];
  const wires = projections.wires.get(path);
  if (wires !== undefined) parts.push(`data-wire="${wires.join(' ')}"`);
  const motions = projections.motions.get(path);
  if (motions !== undefined) parts.push(`data-motion="${motions.join(' ')}"`);
  return parts.join(' ');
}

/** IR-3: canonical App → element. Reads the decoded
 *  NodeKind instead of the integer `tag` hint the canonical model drops. */
function nodeTagOf(k: Node['k']): string {
  if (k.tag === 'NButton') return 'button';
  if (k.tag === 'NText') return 'span';
  return 'div';
}

/** The canonical child entries for a container kind, else empty (leaf kinds). */
function kidsOf(k: Node['k']): readonly ChildEntry[] {
  if (k.tag === 'NStack' || k.tag === 'NGrid' || k.tag === 'NScreen' || k.tag === 'NEach') return k.kids;
  return [];
}

/** Canonical text payload for kinds that carry one, else undefined. */
function contentOf(k: Node['k']): string | undefined {
  if (k.tag === 'NText') return k.content || undefined;
  if (k.tag === 'NButton') return k.label || undefined;
  return undefined;
}

function styleLiteralNode(node: Node, layout: Readonly<Record<string, number>> | undefined): string {
  const parts: string[] = [];
  const keyMap: Record<string, string> = { x: 'left', y: 'top', w: 'width', h: 'height' };
  for (const key of STYLE_KEYS) {
    const value = (node.style as Record<string, number>)[key];
    if (typeof value === 'number') {
      const cssKey = keyMap[key] ?? key;
      parts.push(`${cssKey}: ${value}`);
    }
  }
  const layoutMap: Record<string, string> = {
    min_w: 'minWidth', max_w: 'maxWidth', inset_l: 'marginLeft', inset_r: 'marginRight',
  };
  for (const key of Object.keys(layout ?? {}).toSorted()) {
    const value = layout?.[key];
    const cssKey = layoutMap[key];
    if (cssKey !== undefined && typeof value === 'number') parts.push(`${cssKey}: ${value}`);
  }
  if (parts.length > 0) parts.unshift("position: 'relative'");
  return parts.length === 0 ? '' : ` style={{ ${parts.join(', ')} }}`;
}

/** IR-3: the canonical entry consumes `App`. Document structure comes from the
 *  typed tree; the ephemeral render-time projections (wire/motion/display/click,
 *  collected from State by the wrapper) are re-layered on top — SR-3. */
function emitReactNode(node: Node, projections: Projections, files: ReactSourceFile[]): void {
  const id = node.id;
  const sourcePath = filePath(id);
  const kids = kidsOf(node.k);
  const imports = kids.map((child) => `import ${componentName(child.id)} from '${importPath(sourcePath, filePath(child.id))}';`);
  const tag = nodeTagOf(node.k);
  const name = componentName(id);
  const style = styleLiteralNode(node, projections.layouts.get(id));
  const data = dataLiteral(id, projections);
  const click = projections.clicks.has(id) ? ` onClick={() => wireClick('${id}')}` : '';
  const displayExpr = projections.displays.get(id);
  let content = displayExpr === undefined ? '' : `{readExpr('${displayExpr}')}`;
  if (content === '') {
    const text = contentOf(node.k) ?? projections.texts.get(id);
    if (text !== undefined) content = `{${JSON.stringify(text)}}`;
  }
  const runtimeNames: string[] = [];
  if (click !== '') runtimeNames.push('wireClick');
  if (displayExpr !== undefined) runtimeNames.push('readExpr');
  const runtimeImport =
    runtimeNames.length === 0
      ? ''
      : `import { ${runtimeNames.join(', ')} } from '${importPath(sourcePath, '../runtime.js')}';\n\n`;
  const open = `<${tag}${style} ${data}${click}>`;
  const body =
    kids.length === 0
      ? `export default function ${name}() {\n  return <${tag}${style} ${data}${click}${content === '' ? ' />' : `>${content}</${tag}>`};\n}\n`
      : `export default function ${name}() {\n  return (\n    ${content === '' ? open : `${open}\n      ${content}`}\n      ${kids.map((child) => `<${componentName(child.id)} />`).join('\n      ')}\n    </${tag}>\n  );\n}\n`;
  files.push({
    path: filePath(id),
    body: `${imports.length > 0 ? `${imports.join('\n')}\n\n` : ''}${runtimeImport}${body}`,
  });

  for (const child of kids) {
    emitReactNode({ id: child.id, k: child.k, style: child.style, role: child.role }, projections, files);
  }
}

export function emitReactApp(app: App, projections: Projections, _rootPath: string): readonly ReactSourceFile[] {
  const files: ReactSourceFile[] = [];
  emitReactNode(app.root, projections, files);
  return files.toSorted((a, b) => a.path.localeCompare(b.path));
}

export function emitReactFiles(state: State, rootPath: string): readonly ReactSourceFile[] {
  const app = toApp(state);
  if (app instanceof Error) throw app;
  return emitReactApp(app, collectProjections(state), rootPath);
}
