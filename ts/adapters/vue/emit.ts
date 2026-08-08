//! ts/adapters/vue/emit.ts — the vue emitter (registry entry 'vue',
//! product-horizon "Svelte/Vue importers behind the registered entry points").
//! The folded state emits one `.vue` single-file component per node path, each
//! importing its children, with geometry as an inline numeric style string.
//! The bytes depend only on the state and the root path — the registry
//! contract's per-path determinism. The emitted markup re-imports through the
//! markup reader to the same document events (proved in ts/test-svelte-vue.ts).
import type { State } from '../../index.ts';
import type { TargetFile } from '../registry.ts';

const TAGS = ['div', 'span', 'button', 'section', 'main', 'header', 'footer', 'div'] as const;
const GEOMETRY_KEYS = ['x', 'y', 'w', 'h', 'left', 'top', 'width', 'height'] as const;
const KEY_MAP: Readonly<Record<string, string>> = { x: 'left', y: 'top', w: 'width', h: 'height' };

function isNode(fields: Readonly<Record<string, number>>): boolean {
  return typeof fields['tag'] === 'number' || GEOMETRY_KEYS.some((key) => typeof fields[key] === 'number');
}

function childrenOf(state: State, path: string): string[] {
  const prefix = `${path}/`;
  return Object.keys(state)
    .filter((candidate) => candidate.startsWith(prefix) && !candidate.slice(prefix.length).includes('/'))
    .toSorted((a, b) => a.localeCompare(b));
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

function styleLiteral(fields: Readonly<Record<string, number>>): string {
  const parts: string[] = [];
  for (const key of GEOMETRY_KEYS) {
    const value = fields[key];
    if (typeof value === 'number') parts.push(`${KEY_MAP[key] ?? key}: ${value}px`);
  }
  return parts.length === 0 ? '' : ` style="${parts.join('; ')}"`;
}

/** Decode a content path's text; malformed escapes render nothing (the react
 *  emitter's seam, sweep-13 FINDING 2 class — the emitters share the law). */
function decodeContentText(p: string, slash: number): string | null {
  try {
    return decodeURIComponent(p.slice(slash + 1));
  } catch {
    return null;
  }
}

function textsOf(state: State): ReadonlyMap<string, string> {
  const texts = new Map<string, string>();
  for (const p of Object.keys(state).toSorted()) {
    if (!p.startsWith('content:')) continue;
    const slash = p.lastIndexOf('/');
    if (slash > 8) {
      const nodePath = p.slice(8, slash);
      const text = decodeContentText(p, slash);
      if (text !== null) texts.set(nodePath, text);
    }
  }
  return texts;
}

function nodeTag(fields: Readonly<Record<string, number>>): string {
  const tag = fields['tag'];
  if (typeof tag === 'number' && tag >= 0 && tag < TAGS.length) return TAGS[tag]!;
  return 'div';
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

function emitNode(state: State, path: string, files: TargetFile[], texts: ReadonlyMap<string, string>): void {
  const fields = state[path];
  if (fields === undefined || !isNode(fields)) return;

  const kids = childrenOf(state, path);
  const tag = nodeTag(fields);
  const style = styleLiteral(fields);
  const imports = kids.map((child) => `import ${componentName(child)} from '${importPath(filePath(path), filePath(child))}';`);
  const text = texts.get(path);

  const template =
    kids.length === 0
      ? `  <${tag}${style}>${text ?? ''}</${tag}>\n`
      : `  <${tag}${style}>\n${text !== undefined ? `    ${text}\n` : ''}${kids.map((child) => `    <${componentName(child)} />`).join('\n')}\n  </${tag}>\n`;

  const content =
    imports.length > 0
      ? `<script setup>\n${imports.join('\n')}\n</script>\n\n<template>\n${template}</template>\n`
      : `<template>\n${template}</template>\n`;
  files.push({ path: filePath(path), body: content });

  for (const child of kids) emitNode(state, child, files, texts);
}

export function emitVueFiles(state: State, rootPath: string): readonly TargetFile[] {
  const files: TargetFile[] = [];
  emitNode(state, rootPath, files, textsOf(state));
  return files.toSorted((a, b) => a.path.localeCompare(b.path));
}
