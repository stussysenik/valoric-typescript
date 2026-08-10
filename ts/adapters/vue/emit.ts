//! ts/adapters/vue/emit.ts — the vue emitter (registry entry 'vue',
//! product-horizon "Svelte/Vue importers behind the registered entry points").
//! The folded state emits one `.vue` single-file component per node path, each
//! importing its children, with geometry as an inline numeric style string.
//! The bytes depend only on the state and the root path — the registry
//! contract's per-path determinism. The emitted markup re-imports through the
//! markup reader to the same document events (proved in ts/test-svelte-vue.ts).
import type { State } from '../../index.ts';
import { toApp } from '../../ir/toApp.ts';
import type { App, ChildEntry, Node } from '../../ir/toApp.ts';
import type { TargetFile } from '../registry.ts';

const KEY_MAP: Readonly<Record<string, string>> = { x: 'left', y: 'top', w: 'width', h: 'height' };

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
  return `${path}.vue`;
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

/** IR-3: canonical NodeKind → HTML element. */
function nodeTagOf(k: Node['k']): string {
  switch (k.tag) {
    case 'NText': return 'span';
    case 'NButton': return 'button';
    case 'NInput': return 'input';
    case 'NImg': return 'img';
    default: return 'div';
  }
}

/** The canonical child entries for a container kind, else empty (leaf kinds). */
function kidsOf(k: Node['k']): readonly ChildEntry[] {
  if (k.tag === 'NStack' || k.tag === 'NGrid' || k.tag === 'NScreen' || k.tag === 'NEach') return k.kids;
  return [];
}

function textOfNode(k: Node['k']): string | undefined {
  if (k.tag === 'NText') return k.content || undefined;
  if (k.tag === 'NButton') return k.label || undefined;
  return undefined;
}

function styleOf(style: Node['style']): string {
  const s = style as Record<string, number>;
  const parts: string[] = [];
  for (const key of ['x', 'y', 'w', 'h', 'left', 'top', 'width', 'height'] as const) {
    const value = s[key];
    if (typeof value === 'number') parts.push(`${KEY_MAP[key] ?? key}: ${value}px`);
  }
  return parts.length === 0 ? '' : ` style="${parts.join('; ')}"`;
}

/** IR-3: canonical App → vue. Document structure comes from the typed tree. */
function emitVueNode(node: Node, files: TargetFile[]): void {
  const kids = kidsOf(node.k);
  const tag = nodeTagOf(node.k);
  const style = styleOf(node.style);
  const imports = kids.map((child) => `import ${componentName(child.id)} from '${importPath(filePath(node.id), filePath(child.id))}';`);
  const text = textOfNode(node.k);

  const template =
    kids.length === 0
      ? `  <${tag}${style}>${text ?? ''}</${tag}>\n`
      : `  <${tag}${style}>\n${text !== undefined ? `    ${text}\n` : ''}${kids.map((child) => `    <${componentName(child.id)} />`).join('\n')}\n  </${tag}>\n`;

  const content =
    imports.length > 0
      ? `<script setup>\n${imports.join('\n')}\n</script>\n\n<template>\n${template}</template>\n`
      : `<template>\n${template}</template>\n`;
  files.push({ path: filePath(node.id), body: content });

  for (const child of kids) {
    emitVueNode({ id: child.id, k: child.k, style: child.style, role: child.role }, files);
  }
}

/** IR-3: the canonical entry consumes App. */
export function emitVueFilesApp(app: App, _rootPath: string): readonly TargetFile[] {
  const files: TargetFile[] = [];
  emitVueNode(app.root, files);
  return files.toSorted((a, b) => a.path.localeCompare(b.path));
}

export function emitVueFiles(state: State, rootPath: string): readonly TargetFile[] {
  const app = toApp(state);
  if (app instanceof Error) throw app;
  return emitVueFilesApp(app, rootPath);
}
