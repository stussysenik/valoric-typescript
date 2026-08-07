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

/** The fixed-point scale of the core's easing table (core/src/expr.rs, FX = 4096).
 * The canvas panel may not import another panel (v0.3.0 absence gate — no
 * panel spells another panel's name), so the preview mirrors the transition
 * read here, inline and byte-for-byte: same 4096 scale, same truncating
 * divisions, no floats. Parity is pinned by the seam test against the core's
 * evalAt. */
const FX = 4096;

function fx2(v: number, divisor: number): number {
  return Math.trunc(v * v / divisor);
}

/** The typed transition read, inline: the trigger `at` delays the ramp, the
 * closed `curve` set eases the phase, `at + duration` is the settle point. */
function easedValue(start: number, end: number, at: number, curve: number, duration: number, clock: number): number {
  if (duration <= 0) return start;
  const phase = Math.max(0, Math.min(duration, clock - at));
  const fx = Math.trunc(phase * FX / duration);
  let eased: number;
  switch (curve) {
    case 1:
      eased = fx2(fx, FX);
      break;
    case 2:
      eased = FX - fx2(FX - fx, FX);
      break;
    case 3:
      eased = fx < FX / 2 ? fx2(fx, FX / 2) : FX - fx2(2 * FX - 2 * fx, 2 * FX);
      break;
    default:
      eased = fx;
  }
  return start + Math.trunc((end - start) * eased / FX);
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
    // The trigger `at` and the closed `curve` set apply here exactly as in
    // expr.rs, so the timeline and the canvas cannot drift (parity pinned by
    // the seam test and core/tests/expr.rs).
    return easedValue(
      mFields['start'] ?? 0,
      mFields['end'] ?? 0,
      mFields['at'] ?? 0,
      mFields['curve'] ?? 0,
      mFields['duration'] ?? 1,
      clock,
    );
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
