//! Typed motion (product-horizon: "Upgrade Motion from projection to timeline
//! editing"). A motion node is a typed transition: the trigger `at` delays the
//! ramp (the value holds at `start` before it), the closed `curve` set eases the
//! phase (0 linear, 1 ease_in, 2 ease_out, 3 ease_in_out), and `at + duration`
//! is the settle point. Ops are journaled as one gesture via journalOp; the
//! grammar gate refuses them before any append. The preview reads the same
//! motion the core evaluates: `evaluateMotion` is the fixed-point mirror of
//! core/src/expr.rs `motion_value`, pinned against `evalAt` by ts/test-motion.ts.

import type { Kind, Op } from '../index.ts';
import { readMotionCurve, motionCurves, MOTION_PREFIX } from './curves.ts';

export const MOTION_CURVES = ['linear', 'ease-in', 'ease-out', 'ease-in-out'] as const;
export type MotionCurve = (typeof MOTION_CURVES)[number];

export const CURVE_CODE: Readonly<Record<MotionCurve, number>> = {
  'linear': 0,
  'ease-in': 1,
  'ease-out': 2,
  'ease-in-out': 3,
};

export type { MotionCurveRead, Refusal } from './curves.ts';
export { motionCurves, MOTION_PREFIX };

/**
 * The integration lane's curve read (rules 4.1): a motion curve is document
 * data — an expr/motion/* tree the core evaluates with the clock cell as an
 * input. The evaluator reads it through the lane's typed seam (never
 * re-derived); a curve the seam cannot read refuses by name instead of
 * being guessed. The closed 0..=3 set still maps the surface beside the
 * tree (open question 2: the tree sits beside CURVE_CODE, never replaces
 * it).
 */
export function readCurve(
  state: Readonly<Record<string, Readonly<Record<string, number>>>>,
  path: string,
  clock: number,
): ReturnType<typeof readMotionCurve> {
  if (!path.startsWith(MOTION_PREFIX)) {
    return { kind: 'refusal', refusal: { rule: 'rules_motion_unreadable', path } };
  }
  return readMotionCurve(state, path, clock);
}

/** The create/update input shape: typed tokens only, defaults spelled out. */
export interface MotionSpec {
  readonly start: number;
  readonly end: number;
  readonly duration: number;
  /** Trigger: the clock offset at which the transition begins. Default 0. */
  readonly at?: number;
  /** Easing curve from the closed set. Default 'linear'. */
  readonly curve?: MotionCurve;
}

/** A live motion node read from state — the typed boundary every surface reads. */
export interface Motion {
  readonly path: string;
  readonly target: string;
  readonly start: number;
  readonly end: number;
  readonly duration: number;
  readonly at: number;
  readonly curve: MotionCurve;
  readonly active: number;
}

export function createMotionPath(target: string): string {
  return `motion:${target}`;
}

/** Split a motion path into its target node and field, or null if malformed. */
export function parseMotionTarget(path: string): { readonly node: string; readonly field: string } | null {
  if (!path.startsWith('motion:')) return null;
  const body = path.slice(7);
  const lastDot = body.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === body.length - 1) return null;
  return { node: body.slice(0, lastDot), field: body.slice(lastDot + 1) };
}

/** The typed boundary: a motion is only a motion when its tokens are in the
 * closed sets — active, start/end/duration present, duration positive, trigger
 * non-negative, curve within 0..=3. Anything else is not a motion at the
 * boundary, mirroring the core grammar's refusals. */
export function parseMotion(path: string, fields: Readonly<Record<string, number>>): Motion | null {
  if (!path.startsWith('motion:') || fields['active'] !== 1) {
    return null;
  }
  const target = parseMotionTarget(path);
  const start = fields['start'];
  const end = fields['end'];
  const duration = fields['duration'];

  if (!target || typeof start !== 'number' || typeof end !== 'number' || typeof duration !== 'number') {
    return null;
  }

  const at = fields['at'] ?? 0;
  const curveCode = fields['curve'] ?? 0;
  if (duration <= 0 || at < 0 || curveCode < 0 || curveCode > 3) {
    return null;
  }

  return {
    path,
    target: path.slice(7),
    start,
    end,
    duration,
    at,
    curve: MOTION_CURVES[curveCode] ?? 'linear',
    active: fields['active'] ?? 1,
  };
}

/** The timeline projection: every live motion in the state, sorted by path. */
export function renderMotion(state: Readonly<Record<string, Readonly<Record<string, number>>>>): readonly Motion[] {
  const motions: Motion[] = [];
  for (const [path, fields] of Object.entries(state)) {
    const motion = parseMotion(path, fields);
    if (motion !== null) {
      motions.push(motion);
    }
  }
  motions.sort((a, b) => a.path.localeCompare(b.path));
  return motions;
}

/**
 * `evaluateMotion` — the fixed-point mirror of core/src/expr.rs `motion_value`:
 * phase is clamped to [0, duration] after the `at` trigger, the curve eases the
 * phase in fixed point (FX = 4096), and the value holds at `start` before the
 * trigger and at `end` after `at + duration`. No float enters the document
 * model; the preview and the core agree because ts/test-motion.ts pins the same
 * literals core/tests/expr.rs pins on both legs.
 */
const FX = 4096;

/** Fixed-point square: `v² / divisor`, truncating — the easing primitive both
 * legs share, exact i64 arithmetic with no float in the document model. */
function fx2(v: number, divisor: number): number {
  return Math.trunc(v * v / divisor);
}

export function evaluateMotion(m: Motion, clock: number): number {
  const phase = Math.max(0, Math.min(m.duration, clock - m.at));
  const fx = Math.trunc(phase * FX / m.duration);
  let eased: number;
  switch (m.curve) {
    case 'ease-in':
      eased = fx2(fx, FX);
      break;
    case 'ease-out':
      eased = FX - fx2(FX - fx, FX);
      break;
    case 'ease-in-out':
      eased = fx < FX / 2 ? fx2(fx, FX / 2) : FX - fx2(2 * FX - 2 * fx, 2 * FX);
      break;
    default:
      eased = fx;
  }
  return m.start + Math.trunc((m.end - m.start) * eased / FX);
}

/**
 * The typed create-motion op. `previous` (null for a fresh track) shapes the
 * inverse exactly: undoing a creation removes every field — no tombstone is
 * left behind. The grammar gate refuses the write before any append.
 */
export function createMotionOp(target: string, start: number, end: number, duration: number, at: number, curve: number): Op {
  const path = createMotionPath(target);
  return {
    id: '',
    name: 'motion:create',
    fwd: { [path]: { active: 1, start, end, duration, at, curve } },
    inv: { [path]: { active: null, start: null, end: null, duration: null, at: null, curve: null } },
    from: 0,
    to: 0,
  };
}

/** The typed motion tokens, in canonical (log) order. */
const MOTION_FIELDS = ['active', 'start', 'end', 'duration', 'at', 'curve'] as const;

/**
 * The typed update-motion op: a partial patch over the typed tokens. The
 * inverse restores the prior typed value for each patched field, and an absent
 * token restores an absence (null) — editing undoes to the exact prior bytes.
 * A patch that changes nothing is not an op: `null` means the caller must not
 * journal (fwd == inv would make the DAG's undo re-apply instead of remove —
 * the duplicate_wire lesson, generalized).
 */
export function updateMotionOp(
  state: Readonly<Record<string, Readonly<Record<string, number>>>>,
  path: string,
  patch: Readonly<Partial<Record<'active' | 'start' | 'end' | 'duration' | 'at' | 'curve', number>>>,
): Op | null {
  const live = state[path] ?? {};
  const fwdFields: Record<string, number> = {};
  const invFields: Record<string, number | null> = {};
  for (const key of MOTION_FIELDS) {
    const value = patch[key];
    if (value === undefined || live[key] === value) {
      continue;
    }
    fwdFields[key] = value;
    invFields[key] = live[key] ?? null;
  }
  if (Object.keys(fwdFields).length === 0) {
    return null;
  }
  return {
    id: '',
    name: 'motion:update',
    fwd: { [path]: fwdFields },
    inv: { [path]: invFields },
    from: 0,
    to: 0,
  };
}

/**
 * The typed remove-motion op: every token is removed — no half-node with dead
 * `at`/`curve` fields lingers in the log — and the inverse restores the exact
 * prior bytes.
 */
export function removeMotionOp(
  state: Readonly<Record<string, Readonly<Record<string, number>>>>,
  path: string,
): Op {
  const live = state[path] ?? {};
  const invFields: Record<string, number | null> = {};
  const fwdFields: Record<string, null> = {};
  for (const key of MOTION_FIELDS) {
    fwdFields[key] = null;
    invFields[key] = live[key] ?? null;
  }
  return {
    id: '',
    name: 'motion:remove',
    fwd: { [path]: fwdFields },
    inv: { [path]: invFields },
    from: 0,
    to: 0,
  };
}

export function emitMotionEvent(
  append: (kind: Kind, path: string, fields: Readonly<Record<string, number>>) => void,
  target: string,
  start: number,
  end: number,
  duration: number,
  active: number = 1
): string {
  const path = createMotionPath(target);
  append('mark_open', path, {});
  append('set', path, { start, end, duration, active });
  append('mark_close', path, {});
  return path;
}
