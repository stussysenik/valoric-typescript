import type { Kind } from '../../index.ts';
import type { ReactComponentType, ReactElementNode, ReactImportEvent, ReactImportPlan, ReactNode, ReactRefusal, ReactStyle } from './model.ts';

const TAGS = new Map([
  ['div', 0],
  ['span', 1],
  ['button', 2],
  ['section', 3],
  ['main', 4],
  ['header', 5],
  ['footer', 6],
]);

const STYLE_KEYS = new Set(['x', 'y', 'w', 'h', 'left', 'top', 'width', 'height']);

/** CSS spellings the react emitter writes; the importer maps them back to
 * the document's fields (the markup reader's GEOMETRY_ALIAS law). */
const GEOMETRY_ALIAS: Readonly<Record<string, string>> = {
  left: 'x',
  top: 'y',
  width: 'w',
  height: 'h',
};

function isElement(node: ReactNode): node is ReactElementNode {
  return typeof node === 'object' && node !== null && !Array.isArray(node) && 'type' in node;
}

function isText(node: ReactNode): node is { readonly text: string } {
  return typeof node === 'object' && node !== null && !Array.isArray(node) && 'text' in node;
}

function isComponentType(type: string | ReactComponentType): type is ReactComponentType {
  return typeof type !== 'string';
}

function pathFor(parent: string, index: number): string {
  return `${parent}/${index}`;
}

function pushStyle(fields: Record<string, number>, style: ReactStyle | undefined, refusals: ReactRefusal[], path: string): void {
  if (style === undefined) return;
  for (const [key, value] of Object.entries(style)) {
    if (!STYLE_KEYS.has(key)) {
      refusals.push({ path, construct: `style.${key}`, reason: 'style field is not representable' });
      continue;
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      refusals.push({ path, construct: `style.${key}`, reason: 'style field must be a finite number' });
      continue;
    }
    if (!Number.isInteger(value)) {
      refusals.push({ path, construct: `style.${key}`, reason: 'style field must be an integer (i64 document)' });
      continue;
    }
    fields[GEOMETRY_ALIAS[key] ?? key] = value;
  }
}

function pushProps(node: ReactElementNode, fields: Record<string, number>, refusals: ReactRefusal[], path: string): void {
  for (const [key, value] of Object.entries(node.props ?? {})) {
    if (key === 'style') {
      if (value !== undefined && typeof value === 'object' && !Array.isArray(value)) {
        pushStyle(fields, value as ReactStyle, refusals, path);
      } else if (value !== undefined) {
        refusals.push({ path, construct: 'style', reason: 'style must be an object of numeric fields' });
      }
      continue;
    }
    if (key === 'children') continue;
    refusals.push({ path, construct: `prop:${key}`, reason: 'prop is not representable' });
  }
}

function walk(node: ReactNode, path: string, events: ReactImportEvent[], refusals: ReactRefusal[]): void {
  if (node == null || typeof node === 'boolean') return;
  if (Array.isArray(node)) {
    node.forEach((child, index) => walk(child, pathFor(path, index), events, refusals));
    return;
  }
  if (isText(node)) {
    refusals.push({ path, construct: 'text', reason: 'text nodes are not representable yet' });
    return;
  }
  if (!isElement(node)) {
    return;
  }
  if (isComponentType(node.type)) {
    const hooks = node.type.hooks?.length ? `hooks:${node.type.hooks.join(',')}` : 'component';
    refusals.push({ path, construct: `component:${node.type.name}`, reason: `${hooks} is not representable` });
    return;
  }

  const tag = TAGS.get(node.type);
  if (tag === undefined) {
    refusals.push({ path, construct: `element:${node.type}`, reason: 'tag is not representable' });
    return;
  }

  const fields: Record<string, number> = { tag };
  pushProps(node, fields, refusals, path);
  events.push({ path, fields });

  for (const [index, child] of (node.children ?? []).entries()) {
    walk(child, pathFor(path, index), events, refusals);
  }
}

export function planReactImport(tree: ReactNode, rootPath = 'react/root'): ReactImportPlan {
  const events: ReactImportEvent[] = [];
  const refusals: ReactRefusal[] = [];
  walk(tree, rootPath, events, refusals);
  return { events, refusals };
}

export function appendReactImport(
  append: (kind: Kind, path: string, fields: Readonly<Record<string, number>>) => void,
  plan: ReactImportPlan,
  rootPath = 'react/root',
): number {
  if (plan.events.length === 0) return 0;
  append('mark_open', rootPath, {});
  const sourcePrefix = 'react/root';
  for (const event of plan.events) {
    const mappedPath = event.path.startsWith(sourcePrefix)
      ? rootPath + event.path.slice(sourcePrefix.length)
      : event.path;
    append('set', mappedPath, event.fields);
  }
  append('mark_close', rootPath, {});
  return plan.events.length + 2;
}
