//! apps/launch/preview.tsx — the journey's preview as a read of the document
//! (openspec/changes/launch-loop, spec §4). Folded state → DOM: every node
//! carries data-path and its integer geometry; an active wire or motion
//! becomes data-wire / data-motion on its target; a display expression renders
//! through the runtime readback — the same bindings the emitter uses. No copy
//! of the state lives in this component; the snapshot comes from
//! useSyncExternalStore on the runtime's fold.

import type { ReactElement } from 'react';
import type { State } from '../../ts/canvas/binding.ts';
import { readExpr, wireClick } from './runtime.ts';

const TAGS = ['div', 'span', 'button', 'section', 'main', 'header', 'footer', 'div'] as const;
const GEOM: Record<string, string> = { x: 'left', y: 'top', w: 'width', h: 'height' };
const GEOM_KEYS = ['x', 'y', 'w', 'h'] as const;

export interface EmittedFile {
  readonly path: string;
  readonly size: number;
}

interface Projections {
  readonly wires: ReadonlyMap<string, readonly string[]>;
  readonly motions: ReadonlyMap<string, readonly string[]>;
  readonly displays: ReadonlyMap<string, string>;
}

function collectProjections(state: State): Projections {
  const wires = new Map<string, string[]>();
  const motions = new Map<string, string[]>();
  for (const [path, fields] of Object.entries(state)) {
    if (fields['active'] !== 1) continue;
    if (path.startsWith('wire:')) {
      const parts = path.slice(5).split('->');
      if (parts.length < 2) continue;
      const toNode = nodeOf(parts[1] ?? '');
      if (toNode === null) continue;
      const list = wires.get(toNode) ?? [];
      list.push(`${parts[0]}->${parts[1]}`);
      wires.set(toNode, list);
    } else if (path.startsWith('motion:')) {
      const start = fields['start'];
      const end = fields['end'];
      const duration = fields['duration'];
      if (typeof start !== 'number' || typeof end !== 'number' || typeof duration !== 'number') continue;
      const targetNode = nodeOf(path.slice(7));
      if (targetNode === null) continue;
      const list = motions.get(targetNode) ?? [];
      list.push(`start:${start},end:${end},duration:${duration}`);
      motions.set(targetNode, list);
    }
  }
  const displays = new Map<string, string>();
  for (const [path, fields] of Object.entries(state)) {
    if (!path.startsWith('expr/') || fields['kind'] !== 1) continue;
    const lastSeg = path.slice(path.lastIndexOf('/') + 1);
    if (/^\d+$/.test(lastSeg)) continue;
    for (const key of Object.keys(fields)) {
      if (!key.startsWith('target:')) continue;
      const targetNode = nodeOf(key.slice(7));
      if (targetNode !== null) displays.set(targetNode, path);
    }
  }
  return { wires, motions, displays };
}

function nodeOf(endpoint: string): string | null {
  const dot = endpoint.lastIndexOf('.');
  if (dot <= 0) return null;
  return endpoint.slice(0, dot);
}

function isNode(fields: Readonly<Record<string, number>>): boolean {
  return (
    typeof fields['tag'] === 'number' ||
    typeof fields['kind'] === 'number' ||
    GEOM_KEYS.some((key) => typeof fields[key] === 'number')
  );
}

function childrenOf(state: State, path: string): string[] {
  const prefix = `${path}/`;
  return Object.keys(state)
    .filter((candidate) => candidate.startsWith(prefix) && isNode(state[candidate] ?? {}))
    .filter((candidate) => {
      return !Object.keys(state).some((other) => {
        if (other === candidate || !isNode(state[other] ?? {})) return false;
        return other.startsWith(prefix) && candidate.startsWith(`${other}/`);
      });
    })
    .toSorted((a, b) => a.localeCompare(b));
}

function nodeTag(fields: Readonly<Record<string, number>>): string {
  const tag = fields['tag'];
  if (typeof tag === 'number' && tag >= 0 && tag < TAGS.length) return TAGS[tag] ?? 'div';
  return typeof fields['kind'] === 'number' ? 'expr' : 'div';
}

function geometry(fields: Readonly<Record<string, number>>): React.CSSProperties {
  const style: React.CSSProperties = {};
  for (const key of GEOM_KEYS) {
    const value = fields[key];
    if (typeof value === 'number') style[GEOM[key] as keyof React.CSSProperties] = value;
  }
  if (Object.keys(style).length > 0) style['position'] = 'relative';
  return style;
}

function labelOf(path: string, fields: Readonly<Record<string, number>>): string {
  if (typeof fields['kind'] === 'number') return `${path} kind=${fields['kind']}`;
  const values = Object.entries(fields)
    .filter(([key]) => !GEOM_KEYS.includes(key as (typeof GEOM_KEYS)[number]) && key !== 'tag' && key !== 'active')
    .map(([key, value]) => `${key}=${value}`)
    .join(' ');
  return values === '' ? path : `${path} ${values}`;
}

function renderNode(
  state: State,
  path: string,
  projections: Projections,
): ReactElement {
  const fields = state[path] ?? {};
  const tag = nodeTag(fields);
  const kids = childrenOf(state, path);
  const wires = projections.wires.get(path);
  const motions = projections.motions.get(path);
  const display = projections.displays.get(path);
  const value = display !== undefined ? readExpr(display) : null;
  const attrs: Record<string, string | number | undefined> = {
    'data-path': path,
    'data-wire': wires?.join(' '),
    'data-motion': motions?.join(' '),
  };
  if (display !== undefined) attrs['data-display'] = display;
  const children: ReactElement[] = kids.map((child) => renderNode(state, child, projections));
  if (tag === 'button') {
    return (
      <button
        key={path}
        type="button"
        style={geometry(fields)}
        {...attrs}
        onClick={() => void wireClick(path)}
      >
        <span className="tag">{labelOf(path, fields)}</span>
        {value !== null && <span className="display">{value}</span>}
      </button>
    );
  }
  return (
    <div
      key={path}
      className={tag === 'expr' ? 'preview-node expr' : 'preview-node'}
      style={geometry(fields)}
      {...attrs}
      onClick={() => void wireClick(path)}
    >
      <span className="tag">{labelOf(path, fields)}</span>
      {value !== null && <span className="display">{value}</span>}
      {children}
    </div>
  );
}

export function Preview({
  state,
  files,
}: {
  readonly state: State;
  readonly files: readonly EmittedFile[] | null;
}): ReactElement {
  const projections = collectProjections(state);
  const maximalRoots = Object.keys(state)
    .filter((path) => isNode(state[path] ?? {}))
    .filter((path) => !Object.keys(state).some((other) => other !== path && isNode(state[other] ?? {}) && path.startsWith(`${other}/`)));
  const exprRoot = maximalRoots.some((path) => path.startsWith('expr/')) ? ['expr'] : [];
  const roots = maximalRoots.filter((path) => !path.startsWith('expr/')).toSorted((a, b) => a.localeCompare(b));
  const hasDoc = roots.length > 0 || exprRoot.length > 0;
  return (
    <div>
      <div className={hasDoc ? 'preview-frame has-doc' : 'preview-frame'}>
        {!hasDoc && (
          <div className="preview-empty">
            <strong>Canvas ready</strong>
            <span>Propose a brief above — the folded document renders here, live.</span>
          </div>
        )}
        {[...roots, ...exprRoot].map((root) => renderNode(state, root, projections))}
      </div>
      {files !== null && (
        <details>
          <summary>emitted React files ({files.length}) — {files.reduce((total, file) => total + file.size, 0)} bytes</summary>
          <ul>
            {files.map((file) => (
              <li key={file.path}>
                {file.path} — {file.size} bytes
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
