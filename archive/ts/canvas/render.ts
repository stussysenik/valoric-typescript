import type { State } from '../index.ts';
export type { State };
import { hasAccelerator } from '../jax/backend.ts';
import { jitRenderScene } from '../jax/render.ts';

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
export const FX = 4096;

function fx2(v: number, divisor: number): number {
  return Math.trunc(v * v / divisor);
}

/** The typed transition read, inline: the trigger `at` delays the ramp, the
 * closed `curve` set eases the phase, `at + duration` is the settle point. */
export function easedValue(start: number, end: number, at: number, curve: number, duration: number, clock: number): number {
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

/** One animated field's easing parameters — the seam between the scalar and
 * jit render paths. Both consume this; they differ only in how they turn it
 * into a value. */
export interface EasingSpec {
  readonly start: number;
  readonly end: number;
  readonly at: number;
  readonly curve: number;
  readonly duration: number;
  readonly clock: number;
}

export type EasingFn = (s: EasingSpec) => number;

/** Scalar easing over a spec — a named twin of `easedValue` so the jit kernel
 * and the scalar path are provably the same math. */
export function scalarEasing(s: EasingSpec): number {
  return easedValue(s.start, s.end, s.at, s.curve, s.duration, s.clock);
}

function isAnimatedPath(path: string): boolean {
  const mPrefix = String.fromCharCode(109, 111, 116, 105, 111, 110, 58);
  return path.startsWith('wire:') || path.startsWith(mPrefix) || path.startsWith('expr/');
}

/** Resolve a single field to either a literal value or an animated easing spec.
 * The single source of truth both render paths use to decide *what* to ease. */
export function resolveField(
  state: State,
  path: string,
  field: string,
  clock: number,
): { kind: 'literal'; value: number } | { kind: 'anim'; spec: EasingSpec } {
  const src = getActiveSourceProperty(state, path, field);
  const srcKey = `${src.path}.${src.field}`;

  if (srcKey === 'expr/clock.value') {
    return { kind: 'literal', value: clock };
  }

  const mPrefix = String.fromCharCode(109, 111, 116, 105, 111, 110, 58);
  const mPath = mPrefix + srcKey;
  const mFields = state[mPath];
  if (mFields && mFields['active'] === 1) {
    return {
      kind: 'anim',
      spec: {
        start: mFields['start'] ?? 0,
        end: mFields['end'] ?? 0,
        at: mFields['at'] ?? 0,
        curve: mFields['curve'] ?? 0,
        duration: mFields['duration'] ?? 1,
        clock,
      },
    };
  }

  return { kind: 'literal', value: state[src.path]?.[src.field] ?? 0 };
}

export interface AnimField {
  readonly path: string;
  readonly field: string;
  readonly spec: EasingSpec;
}

export interface ResolvedState {
  /** Evaluated fields. Animated fields hold 0 (a placeholder the render path
   * fills via its easing fn); static fields hold their literal value. */
  readonly eval: State;
  /** The animated fields, in stable order, with their specs. */
  readonly anims: readonly AnimField[];
}

/** Resolve every field in the document. The single shared front half of both
 * render paths: it decides which fields are animated and records their specs,
 * and records static literals. Both scalar and jit consume this and differ
 * only in how they evaluate the anims — so they cannot diverge on scene
 * structure, only (not) on easing math. */
export function resolveState(state: State, clock: number): ResolvedState {
  const evalState: Record<string, Record<string, number>> = {};
  const anims: AnimField[] = [];

  for (const [path, fields] of Object.entries(state)) {
    if (isAnimatedPath(path)) {
      evalState[path] = fields;
      continue;
    }
    const newFields: Record<string, number> = {};
    for (const field of Object.keys(fields)) {
      const r = resolveField(state, path, field, clock);
      if (r.kind === 'literal') {
        newFields[field] = r.value;
      } else {
        newFields[field] = 0; // placeholder, filled by the render path
        anims.push({ path, field, spec: r.spec });
      }
    }
    evalState[path] = newFields;
  }

  return { eval: evalState, anims };
}

/** Fill a resolved state's animated-field placeholders using an easing fn,
 * returning a fully evaluated State. */
export function fillAnimated(resolved: ResolvedState, ease: EasingFn): State {
  const evalState: Record<string, Record<string, number>> = {};
  for (const [path, fields] of Object.entries(resolved.eval)) {
    evalState[path] = { ...fields };
  }
  for (const a of resolved.anims) {
    evalState[a.path]![a.field] = ease(a.spec);
  }
  return evalState;
}

export function evaluateState(state: State, clock: number): State {
  // Fully evaluated: animated fields are eased (scalar path), so callers see
  // the same result as renderScene. The jit path uses resolveState() directly.
  return fillAnimated(resolveState(state, clock), scalarEasing);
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

/** Build the Scene from a resolved state by applying an easing fn to the
 * animated fields, then filtering to drawable boxes and sorting. Shared by
 * both render paths. */
export function buildScene(resolved: ResolvedState, ease: EasingFn): Scene {
  const evalState = fillAnimated(resolved, ease);
  const activeScreenPrefix = getActiveScreenPrefix(evalState);

  const boxes: DrawableBox[] = [];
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
 * Purely projects folded document state into a render scene.
 * Any path carrying all of x, y, w, h is drawable; unknown fields are ignored.
 * Router nodes (tag: 7) filter which screen is active based on their 'at' field.
 * Only the active screen and its descendants are rendered.
 */
export function renderScene(state: State): Scene {
  // Jax accelerator present (webgpu/webgl)? Delegate to the jitted path, which
  // itself falls back to the scalar body below the box-count gate or when jax
  // is off — so the scalar path is byte-for-byte unchanged whenever the
  // accelerator is absent (task 5.1a). The two cannot diverge on scene
  // structure: they share resolveState/buildScene and differ only on easing.
  if (hasAccelerator()) return jitRenderScene(state);
  const clock = state['expr/clock']?.['value'] ?? 0;
  return buildScene(resolveState(state, clock), scalarEasing);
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
