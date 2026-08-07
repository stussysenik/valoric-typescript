import type { Kind, Op } from '../index.ts';

export interface Wire {
  readonly path: string;
  readonly from: string;
  readonly to: string;
  readonly active: number;
}

export function createWirePath(from: string, to: string): string {
  return `wire:${from}->${to}`;
}

export function parseWire(path: string, fields: Readonly<Record<string, number>>): Wire | null {
  if (!path.startsWith('wire:') || fields['active'] !== 1) {
    return null;
  }
  const body = path.slice(5);
  const parts = body.split('->');
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return null;
  }
  return {
    path,
    from: parts[0],
    to: parts[1],
    active: fields['active'] ?? 1,
  };
}

export function renderWires(state: Readonly<Record<string, Readonly<Record<string, number>>>>): readonly Wire[] {
  const wires: Wire[] = [];
  for (const [path, fields] of Object.entries(state)) {
    const wire = parseWire(path, fields);
    if (wire !== null) {
      wires.push(wire);
    }
  }
  wires.sort((a, b) => a.path.localeCompare(b.path));
  return wires;
}

export function emitWireEvents(
  append: (kind: Kind, path: string, fields: Readonly<Record<string, number>>) => void,
  from: string,
  to: string,
  active: number = 1
): string {
  const path = createWirePath(from, to);
  append('mark_open', path, {});
  append('set', path, { active });
  append('mark_close', path, {});
  return path;
}

/** The typed connect op: forward writes the wire's active flag, inverse
 * removes it — the DAG's undo is the disconnect. Journaled as one gesture via
 * journalOp; the grammar gate refuses it before any append. */
export function connectOp(from: string, to: string): Op {
  const path = createWirePath(from, to);
  return {
    id: '',
    name: 'connect',
    fwd: { [path]: { active: 1 } },
    inv: { [path]: { active: null } },
    from: 0,
    to: 0,
  };
}

/** The typed disconnect op: inverse of connect. */
export function disconnectOp(path: string): Op {
  return {
    id: '',
    name: 'disconnect',
    fwd: { [path]: { active: null } },
    inv: { [path]: { active: 1 } },
    from: 0,
    to: 0,
  };
}
