//! ts/adapters/svelte/emit.ts — the svelte emitter (registry entry 'svelte',
//! product-horizon "Svelte/Vue importers behind the registered entry points").
//! The folded state emits one `.svelte` component file per node path, each
//! importing its children, with geometry as an inline numeric style string.
//! The bytes depend only on the state and the root path — the registry
//! contract's per-path determinism. The emitted markup re-imports through the
//! markup reader to the same document events (proved in ts/test-svelte-vue.ts).
import type { State } from '../../index.ts';
import type { TargetFile } from '../registry.ts';
import { toApp } from '../../ir/toApp.ts';
import type { App, Node } from '../../ir/toApp.ts';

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

function posixDirname(path: string): string {
  const parts = path.split('/').filter(Boolean);
  if (parts.length <= 1) return '.';
  return parts.slice(0, -1).join('/');
}

function posixRelative(from: string, to: string): string {
  const fromParts = from.split('/').filter(Boolean);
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

/** Consumes the canonical App directly (IR-3). Maps NodeKind → element. */
function emitSvelteNode(node: Node, files: TargetFile[]): void {
  const id = node.id;
  const kids = kidsOf(node);
  const tag = nodeTagOf(node);
  const style = styleOfNode(node);
  const text = textOfNode(node);
  const filePath = `${id}.svelte`;
  const imports = kids.map((kid) => {
    const childPath = `${kid.id}.svelte`;
    return `import ${componentName(kid.id)} from '${importPath(filePath, childPath)}'`;
  });

  const body =
    kids.length === 0
      ? `<${tag}${style}>${text ?? ''}</${tag}>`
      : `<${tag}${style}>\n${text !== undefined ? `  ${text}\n` : ''}${kids.map((kid) => `  <${componentName(kid.id)} />`).join('\n')}\n</${tag}>`;
  const content =
    imports.length > 0 ? `<script>\n${imports.join('\n')}\n</script>\n\n${body}\n` : `${body}\n`;
  files.push({ path: filePath, body: content });

  for (const kid of kids) emitSvelteNode(kid, files);
}

/** The canonical NodeKind → HTML element the old `nodeTag` approximated. */
function nodeTagOf(node: Node): string {
  if (node.k.tag === 'NButton') return 'button';
  // NText carries no tag hint in the canonical IR; the round-trip contract
  // requires the emitted element to re-import to the same document tag the
  // markup reader produced (span = tag 1), so emit span — mirrors react/vue.
  if (node.k.tag === 'NText') return 'span';
  return 'div';
}

function kidsOf(node: Node): Node[] {
  const k = node.k;
  const raw = k.tag === 'NStack' || k.tag === 'NGrid' || k.tag === 'NScreen' ? k.kids : [];
  return raw.map((c) => ({ id: c.id, k: c.k, style: c.style, role: c.role }));
}

function styleOfNode(node: Node): string {
  // The canonical Style carries the same x/y/w/h keys the importer emits; map
  // them to CSS pixels on the way out (mirrors the original styleLiteral).
  const s = node.style;
  const parts: string[] = [];
  const x = s.x ?? s.left;
  const y = s.y ?? s.top;
  const w = s.w ?? s.width;
  const h = s.h ?? s.height;
  if (x !== undefined) parts.push(`left: ${x}px`);
  if (y !== undefined) parts.push(`top: ${y}px`);
  if (w !== undefined) parts.push(`width: ${w}px`);
  if (h !== undefined) parts.push(`height: ${h}px`);
  return parts.length === 0 ? '' : ` style="${parts.join('; ')}"`;
}

function textOfNode(node: Node): string | undefined {
  const k = node.k;
  if (k.tag === 'NText') return k.content || undefined;
  if (k.tag === 'NButton') return k.label || undefined;
  return undefined;
}

/** IR-3: the canonical entry consumes App. */
export function emitSvelteFilesApp(app: App, _rootPath: string): readonly TargetFile[] {
  const files: TargetFile[] = [];
  emitSvelteNode(app.root, files);
  return files.toSorted((a, b) => a.path.localeCompare(b.path));
}

export function emitSvelteFiles(state: State, rootPath: string): readonly TargetFile[] {
  const app = toApp(state);
  if (app instanceof Error) throw app;
  return emitSvelteFilesApp(app, rootPath);
}
