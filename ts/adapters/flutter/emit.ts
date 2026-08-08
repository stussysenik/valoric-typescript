import type { State } from '../../index.ts';
import type { FlutterSourceFile } from './model.ts';

const STYLE_KEYS = ['left', 'top', 'width', 'height', 'x', 'y', 'w', 'h'] as const;

interface Projections {
  readonly wires: ReadonlyMap<string, readonly string[]>;
  readonly motions: ReadonlyMap<string, readonly string[]>;
  readonly texts: ReadonlyMap<string, string>;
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
  return { wires, motions, texts };
}

function isNode(fields: Readonly<Record<string, number>>): boolean {
  return typeof fields['tag'] === 'number' || 
         typeof fields['kind'] === 'number' ||
         STYLE_KEYS.some((key) => typeof fields[key] === 'number');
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

function emitNode(
  state: State,
  path: string,
  rootPath: string,
  projections: Projections,
  files: FlutterSourceFile[],
): void {
  const fields = state[path];
  if (fields === undefined || !isNode(fields)) return;

  const kids = childrenOf(state, path);
  const sourcePath = filePath(path);
  const imports = kids.map((child) => `import '${importPath(sourcePath, filePath(child))}';`);
  const name = componentName(path);

  // Extract comments for data properties
  const comments: string[] = [`    // data-path="${path}"`];
  const wires = projections.wires.get(path);
  if (wires !== undefined) comments.push(`    // data-wire="${wires.join(' ')}"`);
  const motions = projections.motions.get(path);
  if (motions !== undefined) comments.push(`    // data-motion="${motions.join(' ')}"`);

  const commentBlock = comments.join('\n');

  // Geometry
  const x = fields['x'] ?? fields['left'];
  const y = fields['y'] ?? fields['top'];
  const w = fields['w'] ?? fields['width'];
  const h = fields['h'] ?? fields['height'];
  const constraints = constraintArgs(state[`layout:${path}`]);
  const text = projections.texts.get(path);

  let childWidget: string;
  if (kids.length === 0) {
    childWidget = text !== undefined ? `Text(${JSON.stringify(text)})` : 'Container()';
  } else {
    const stackKids = [
      ...(text !== undefined ? [`const Text(${JSON.stringify(text)})`] : []),
      ...kids.map((child) => `const ${componentName(child)}()`)
    ];
    childWidget = `Stack(\n          children: [\n            ${stackKids.join(',\n            ')},\n          ],\n        )`;
  }

  let body: string;
  if (path === rootPath) {
    // Root widget returns Container directly, no Positioned
    const containerArgs: string[] = [];
    if (typeof w === 'number') containerArgs.push(`width: ${w}.0`);
    if (typeof h === 'number') containerArgs.push(`height: ${h}.0`);
    if (constraints.length > 0) {
      containerArgs.push(`constraints: BoxConstraints(${constraints.join(', ')})`);
    }
    if (kids.length > 0 || text !== undefined) containerArgs.push(`child: ${childWidget}`);
    
    body = `class ${name} extends StatelessWidget {\n  const ${name}({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n${commentBlock}\n    return Container(\n      ${containerArgs.join(',\n      ')}\n    );\n  }\n}\n`;
  } else {
    // Non-root returns Positioned if geometry is present
    const hasGeometry = typeof x === 'number' || typeof y === 'number' || typeof w === 'number' || typeof h === 'number';
    if (hasGeometry) {
      const posArgs: string[] = [];
      if (typeof x === 'number') posArgs.push(`left: ${x}.0`);
      if (typeof y === 'number') posArgs.push(`top: ${y}.0`);
      if (typeof w === 'number') posArgs.push(`width: ${w}.0`);
      if (typeof h === 'number') posArgs.push(`height: ${h}.0`);
      
       const child = `Container(${kids.length > 0 || text !== undefined ? `child: ${childWidget}` : ''})`;
       const constrained = constraints.length > 0
         ? `ConstrainedBox(constraints: BoxConstraints(${constraints.join(', ')}), child: ${child})`
         : child;
       const containerArgs = `child: ${constrained}`;
       posArgs.push(`child: Container(${containerArgs})`);
      
      body = `class ${name} extends StatelessWidget {\n  const ${name}({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n${commentBlock}\n    return Positioned(\n      ${posArgs.join(',\n      ')}\n    );\n  }\n}\n`;
    } else {
       const child = `Container(${kids.length > 0 || text !== undefined ? `child: ${childWidget}` : ''})`;
       const constrained = constraints.length > 0
         ? `ConstrainedBox(constraints: BoxConstraints(${constraints.join(', ')}), child: ${child})`
         : child;
       const containerArgs = `child: ${constrained}`;
       body = `class ${name} extends StatelessWidget {\n  const ${name}({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n${commentBlock}\n    return Container(\n      ${containerArgs}\n    );\n  }\n}\n`;
    }
  }

  files.push({
    path: filePath(path),
    body: `import 'package:flutter/material.dart';\n${imports.length > 0 ? `${imports.join('\n')}\n` : ''}\n${body}`,
  });

  for (const child of kids) {
    emitNode(state, child, rootPath, projections, files);
  }
}

export function emitFlutterFiles(state: State, rootPath: string): readonly FlutterSourceFile[] {
  const files: FlutterSourceFile[] = [];
  const projections = collectProjections(state);
  emitNode(state, rootPath, rootPath, projections, files);
  return files.toSorted((a, b) => a.path.localeCompare(b.path));
}
