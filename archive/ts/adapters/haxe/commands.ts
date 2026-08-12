// The command and locator contract (haxe-unification 1.4): one command
// registry across native and web seams. The data lives in commands.json —
// a mirror of the pin's Shell.table(BNone) rows, proven byte-identical by
// the gate — and the functions below resolve commands and stable component
// paths by name, refusing unknown names before anything can dispatch or
// append. The section printers reproduce the face leg's prints
// (ProveCommands.hx) exactly, so the gate can diff them.

import { readFileSync } from 'node:fs';
import { RefusalError, type Refusal } from '../../index.ts';

export interface CommandRow { name: string; key: string; menu: string }

interface Node { id: string; k: string; dir?: string }
interface Edge { dst: string; fn: string; slot: string; src: string }
export interface App {
  root: { id: string; k: string; dir: string; kids: Node[] };
  edges: Edge[];
}

const rows: CommandRow[] = JSON.parse(
  readFileSync(new URL('./commands.json', import.meta.url), 'utf8'),
) as CommandRow[];

/** The App bytes arrive as a string and are parsed at the seam boundary. */
export function parseApp(bytes: string): App {
  try {
    return JSON.parse(bytes) as App;
  } catch {
    throw new RefusalError({ rule: 'app:parse', path: 'shared' } satisfies Refusal);
  }
}

/** The pin's Say.kind words, one per App kind the projection can emit. */
const KIND_WORD: Readonly<Record<string, string>> = {
  stack: 'Column', text: 'Label', button: 'Button', input: 'Field',
  each: 'Each', img: 'Image', grid: 'Grid', screen: 'Screens',
};

/** Registry read as lines, the same shape the face leg prints. */
export function registryLines(): string[] {
  return [...rows.map((r) => `${r.name}|${r.key}|${r.menu}`), `doorway: Commands|k|View`];
}

/** One command by name; an off-table name is a named refusal, pre-dispatch. */
export function resolveCommand(name: string): CommandRow {
  const row = rows.find((r) => r.name === name);
  if (row === undefined) throw new RefusalError({ rule: 'command:unknown', path: name } satisfies Refusal);
  return row;
}

/** Stable paths in document order (parents before children). */
export function nodeLines(app: App): Node[] {
  const out: Node[] = [{ id: app.root.id, k: app.root.k, dir: app.root.dir }];
  for (const kid of app.root.kids) out.push(kid);
  return out;
}

/** The word a node kind reads as, matching Say.kind in the pin. */
export function nodeWord(n: Node): string {
  if (n.k === 'stack') return n.dir === 'v' ? 'Column' : 'Row';
  return KIND_WORD[n.k] ?? n.k;
}

/** Locator section: stable paths in document order, id|word. */
export function locatorLines(app: App): string[] {
  return nodeLines(app).map((n) => `${n.id}|${nodeWord(n)}`);
}

/** Edges section: one canonical line per relationship edge. */
export function edgeLines(app: App): string[] {
  return app.edges.map((e) => JSON.stringify({ dst: e.dst, fn: e.fn, slot: e.slot, src: e.src }));
}

/** One stable path by node id; an unknown path is a named refusal. */
export function locate(app: App, id: string): Node {
  const node = nodeLines(app).find((n) => n.id === id);
  if (node === undefined) throw new RefusalError({ rule: 'locator:unknown', path: id } satisfies Refusal);
  return node;
}

/** The diffable contract: registry + locator + edges, exactly as the face prints. */
export function contractLines(app: App): string[] {
  return [...registryLines(), ...locatorLines(app), ...edgeLines(app)];
}
