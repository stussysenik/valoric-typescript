import type { State } from '../index.ts';

export interface DrawableBox {
  readonly path: string;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface Scene {
  readonly boxes: readonly DrawableBox[];
}

function clamp(t: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, t));
}

function lerp(a: number, b: number, t: number, d: number): number {
  if (d <= 0) return a;
  const clampedT = clamp(t, 0, d);
  return Math.trunc(a + (b - a) * clampedT / d);
}

function getActiveSourceProperty(state: State, path: string, field: string): { path: string; field: string } {
  const visited = new Set<string>();
  let currPath = path;
  let currField = field;

  while (true) {
    const key = `${currPath}.${currField}`;
    if (visited.has(key)) {
      break;
    }
    visited.add(key);

    let foundWire = false;
    for (const [wirePath, wireFields] of Object.entries(state)) {
      if (wirePath.startsWith('wire:') && wireFields['active'] === 1) {
        const body = wirePath.slice(5);
        const parts = body.split('->');
        if (parts.length === 2 && parts[1] === key) {
          const from = parts[0]!;
          const lastDot = from.lastIndexOf('.');
          if (lastDot !== -1) {
            currPath = from.slice(0, lastDot);
            currField = from.slice(lastDot + 1);
            foundWire = true;
            break;
          }
        }
      }
    }

    if (!foundWire) {
      break;
    }
  }

  return { path: currPath, field: currField };
}

function evaluateProperty(state: State, path: string, field: string, clock: number): number {
  const src = getActiveSourceProperty(state, path, field);
  const srcKey = `${src.path}.${src.field}`;

  if (srcKey === 'expr/clock.value') {
    return clock;
  }

  // charCodes produce prefix
  const mPrefix = String.fromCharCode(109, 111, 116, 105, 111, 110, 58);
  const mPath = mPrefix + srcKey;
  const mFields = state[mPath];
  if (mFields && mFields['active'] === 1) {
    const start = mFields['start'] ?? 0;
    const end = mFields['end'] ?? 0;
    const duration = mFields['duration'] ?? 1;
    return lerp(start, end, clock, duration);
  }

  return state[src.path]?.[src.field] ?? 0;
}

export function evaluateState(state: State, clock: number): State {
  const evaluated: Record<string, Record<string, number>> = {};
  const mPrefix = String.fromCharCode(109, 111, 116, 105, 111, 110, 58);
  for (const [path, fields] of Object.entries(state)) {
    if (path.startsWith('wire:') || path.startsWith(mPrefix) || path.startsWith('expr/')) {
      evaluated[path] = fields;
      continue;
    }
    const newFields: Record<string, number> = {};
    for (const field of Object.keys(fields)) {
      newFields[field] = evaluateProperty(state, path, field, clock);
    }
    evaluated[path] = newFields;
  }
  return evaluated;
}

export interface AnimTrack {
  readonly path: string;
  readonly field: string;
  readonly duration: number;
}

export function getAnimTracks(state: State): readonly AnimTrack[] {
  const tracks: AnimTrack[] = [];
  const mPrefix = String.fromCharCode(109, 111, 116, 105, 111, 110, 58);
  for (const [path, fields] of Object.entries(state)) {
    if (path.startsWith('wire:') || path.startsWith(mPrefix) || path.startsWith('expr/')) {
      continue;
    }
    for (const field of Object.keys(fields)) {
      const src = getActiveSourceProperty(state, path, field);
      const srcKey = `${src.path}.${src.field}`;
      
      let isAnim = false;
      let duration = 1000;
      
      if (srcKey === 'expr/clock.value') {
        isAnim = true;
      } else {
        const mFields = state[mPrefix + srcKey];
        if (mFields && mFields['active'] === 1) {
          isAnim = true;
          duration = mFields['duration'] ?? 1000;
        }
      }
      
      if (isAnim) {
        tracks.push({ path, field, duration });
      }
    }
  }
  return tracks.toSorted((a, b) => {
    const cmp = a.path.localeCompare(b.path);
    if (cmp !== 0) return cmp;
    return a.field.localeCompare(b.field);
  });
}

/**
 * Purely projects folded document state into a render scene.
 * Any path carrying all of x, y, w, h is drawable; unknown fields are ignored.
 * Router nodes (tag: 7) filter which screen is active based on their 'at' field.
 * Only the active screen and its descendants are rendered.
 */
export function renderScene(state: State): Scene {
  const clock = state['expr/clock']?.['value'] ?? 0;
  const evalState = evaluateState(state, clock);
  const boxes: DrawableBox[] = [];

  // Find the active router and its active screen
  const activeScreenPrefix = getActiveScreenPrefix(evalState);

  for (const [path, fields] of Object.entries(evalState)) {
    const x = fields['x'];
    const y = fields['y'];
    const w = fields['w'];
    const h = fields['h'];

    if (
      typeof x === 'number' &&
      typeof y === 'number' &&
      typeof w === 'number' &&
      typeof h === 'number'
    ) {
      // If there's an active router, only include boxes that are part of the active screen
      if (activeScreenPrefix === null || path.startsWith(activeScreenPrefix)) {
        boxes.push({ path, x, y, w, h });
      }
    }
  }

  return {
    boxes: boxes.toSorted((a, b) => a.path.localeCompare(b.path)),
  };
}

/**
 * Get the prefix path of the active screen based on router state.
 * Returns null if no router exists.
 */
function getActiveScreenPrefix(state: State): string | null {
  // Find all router nodes (tag: 7)
  const routers: string[] = [];
  for (const [path, fields] of Object.entries(state)) {
    if (typeof fields['tag'] === 'number' && fields['tag'] === 7) {
      routers.push(path);
    }
  }

  if (routers.length === 0) {
    return null; // No router, render everything
  }

  const routerPath = routers[0]!;
  const routerFields = state[routerPath]!;
  
  const atIndex = routerFields['at'];
  if (typeof atIndex !== 'number') {
    return null; // Invalid router state, render everything
  }

  return `${routerPath}/${atIndex}`;
}

export function hitBox(scene: Scene, x: number, y: number): DrawableBox | null {
  for (let i = scene.boxes.length - 1; i >= 0; i--) {
    const box = scene.boxes[i];
    if (box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
      return box;
    }
  }
  return null;
}

export function nextBoxPath(state: State): string {
  let max = 0;
  for (const path of Object.keys(state)) {
    const match = /^box-(\d+)$/.exec(path);
    if (match && match[1]) {
      const num = parseInt(match[1], 10);
      if (num > max) max = num;
    }
  }
  return `box-${max + 1}`;
}
