import type { State } from '../../index.ts';
import type { FlutterSourceFile } from './model.ts';
import { toApp } from '../../ir/toApp.ts';
import type { App, ChildEntry, Node } from '../../ir/toApp.ts';

interface Projections {
  readonly wires: ReadonlyMap<string, readonly string[]>;
  readonly motions: ReadonlyMap<string, readonly string[]>;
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
      const toNode = to.includes('.') ? to.split('.').slice(0, -1).join('.') : to;
      const list = wires.get(toNode) ?? [];
      list.push(`${parts[0]}->${parts[1]}`);
      wires.set(toNode, list);
    } else if (p.startsWith('motion:')) {
      const start = fields['start'];
      const end = fields['end'];
      const duration = fields['duration'];
      if (typeof start !== 'number' || typeof end !== 'number' || typeof duration !== 'number') continue;
      const target = p.slice(7);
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
  return { wires, motions, texts, layouts };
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
  return `${path}.dart`;
}

function constraintArgs(layout: Readonly<Record<string, number>> | undefined): string[] {
  if (layout === undefined) return [];
  const args: string[] = [];
  if (typeof layout['min_w'] === 'number') args.push(`minWidth: ${layout['min_w']}.0`);
  if (typeof layout['max_w'] === 'number') args.push(`maxWidth: ${layout['max_w']}.0`);
  return args;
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

/** IR-3: canonical App → Flutter. Document structure comes from the typed
 *  tree; the ephemeral render-time projections (wire/motion/text/layout,
 *  collected from State by the wrapper) are re-layered on top — SR-3. */
function emitFlutterNode(
  node: Node,
  rootPath: string,
  projections: Projections,
  files: FlutterSourceFile[],
): void {
  const id = node.id;
  const kids = kidsOf(node.k);
  const sourcePath = filePath(id);
  const imports = kids.map((child) => `import '${importPath(sourcePath, filePath(child.id))}';`);
  const name = componentName(id);

  const comments: string[] = [`    // data-path="${id}"`];
  const wires = projections.wires.get(id);
  if (wires !== undefined) comments.push(`    // data-wire="${wires.join(' ')}"`);
  const motions = projections.motions.get(id);
  if (motions !== undefined) comments.push(`    // data-motion="${motions.join(' ')}"`);
  const commentBlock = comments.join('\n');

  const x = (node.style as Record<string, number>)['x'] ?? (node.style as Record<string, number>)['left'];
  const y = (node.style as Record<string, number>)['y'] ?? (node.style as Record<string, number>)['top'];
  const w = (node.style as Record<string, number>)['w'] ?? (node.style as Record<string, number>)['width'];
  const h = (node.style as Record<string, number>)['h'] ?? (node.style as Record<string, number>)['height'];
  const constraints = constraintArgs(projections.layouts.get(id));
  const text = textOfNode(node.k) ?? projections.texts.get(id);

  let childWidget: string;
  if (kids.length === 0) {
    childWidget = text !== undefined ? `Text(${JSON.stringify(text)})` : 'Container()';
  } else {
    const stackKids = [
      ...(text !== undefined ? [`const Text(${JSON.stringify(text)})`] : []),
      ...kids.map((child) => `const ${componentName(child.id)}()`),
    ];
    childWidget = `Stack(\n          children: [\n            ${stackKids.join(',\n            ')},\n          ],\n        )`;
  }

  let body: string;
  if (id === rootPath) {
    const containerArgs: string[] = [];
    if (typeof w === 'number') containerArgs.push(`width: ${w}.0`);
    if (typeof h === 'number') containerArgs.push(`height: ${h}.0`);
    if (constraints.length > 0) containerArgs.push(`constraints: BoxConstraints(${constraints.join(', ')})`);
    if (kids.length > 0 || text !== undefined) containerArgs.push(`child: ${childWidget}`);
    body = `class ${name} extends StatelessWidget {\n  const ${name}({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n${commentBlock}\n    return Container(\n      ${containerArgs.join(',\n      ')}\n    );\n  }\n}\n`;
  } else {
    const hasGeometry = typeof x === 'number' || typeof y === 'number' || typeof w === 'number' || typeof h === 'number';
    if (hasGeometry) {
      const posArgs: string[] = [];
      if (typeof x === 'number') posArgs.push(`left: ${x}.0`);
      if (typeof y === 'number') posArgs.push(`top: ${y}.0`);
      if (typeof w === 'number') posArgs.push(`width: ${w}.0`);
      if (typeof h === 'number') posArgs.push(`height: ${h}.0`);
      const child = `Container(${kids.length > 0 || text !== undefined ? `child: ${childWidget}` : ''})`;
      const constrained = constraints.length > 0 ? `ConstrainedBox(constraints: BoxConstraints(${constraints.join(', ')}), child: ${child})` : child;
      posArgs.push(`child: Container(child: ${constrained})`);
      body = `class ${name} extends StatelessWidget {\n  const ${name}({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n${commentBlock}\n    return Positioned(\n      ${posArgs.join(',\n      ')}\n    );\n  }\n}\n`;
    } else {
      const child = `Container(${kids.length > 0 || text !== undefined ? `child: ${childWidget}` : ''})`;
      const constrained = constraints.length > 0 ? `ConstrainedBox(constraints: BoxConstraints(${constraints.join(', ')}), child: ${child})` : child;
      body = `class ${name} extends StatelessWidget {\n  const ${name}({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n${commentBlock}\n    return Container(\n      child: ${constrained}\n    );\n  }\n}\n`;
    }
  }

  files.push({
    path: filePath(id),
    body: `import 'package:flutter/material.dart';\n${imports.length > 0 ? `${imports.join('\n')}\n` : ''}\n${body}`,
  });

  for (const child of kids) {
    emitFlutterNode({ id: child.id, k: child.k, style: child.style, role: child.role }, rootPath, projections, files);
  }
}

function kidsOf(k: Node['k']): readonly ChildEntry[] {
  if (k.tag === 'NStack' || k.tag === 'NGrid' || k.tag === 'NScreen' || k.tag === 'NEach') return k.kids;
  return [];
}

function textOfNode(k: Node['k']): string | undefined {
  if (k.tag === 'NText') return k.content || undefined;
  if (k.tag === 'NButton') return k.label || undefined;
  return undefined;
}

export function emitFlutterApp(app: App, projections: Projections, rootPath: string): readonly FlutterSourceFile[] {
  const files: FlutterSourceFile[] = [];
  emitFlutterNode(app.root, rootPath, projections, files);
  return files.toSorted((a, b) => a.path.localeCompare(b.path));
}

export function emitFlutterFiles(state: State, rootPath: string): readonly FlutterSourceFile[] {
  const app = toApp(state);
  if (app instanceof Error) throw app;
  return emitFlutterApp(app, collectProjections(state), rootPath);
}
