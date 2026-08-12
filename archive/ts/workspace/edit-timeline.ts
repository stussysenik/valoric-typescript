//! ts/workspace/edit-timeline.ts — the timeline editor (edit wave lane 6,
//! openspec/changes/edit/specs/edit-timeline). The Motion page's timeline is
//! an editor: tracks add and remove, keyframes place and move, and every act
//! journals ordinary document events with an EXPLICIT time field (`t_key` —
//! never the injected clock `t`, which the fold does not read, T5), refused by
//! name before any append. The timeline stays a projection: durations and
//! keyframes are document data, the `rulerEnd` law holds, and the preview
//! reads the same motion seam the editor writes (ts/motion/index.ts).
//!
//! The remove law: a track that still carries keyframes refuses
//! (`edit_timeline_has_keyframes`) — the lane never guesses a re-parenting.

import type { Op, State } from '../index.ts';
import { rulerEnd } from './timeline.ts';
import { createMotionOp, parseMotion, renderMotion } from '../motion/index.ts';

export const TIMELINE_REFUSALS = {
  missingTime: 'edit_timeline_missing_time',
  badTime: 'edit_timeline_bad_time',
  hasKeyframes: 'edit_timeline_has_keyframes',
} as const;

export interface TimelineRefusal {
  readonly rule: string;
  readonly path: string;
}

/** One keyframe on a track: an explicit time and value, read from the folded
 * motion node's extra fields — the one shape both the editor and the preview
 * read. */
export interface Keyframe {
  readonly t_key: number;
  readonly value: number;
}

/** The keyframes a track carries, sorted by time. A track with no keyframes
 * yields an empty list — never a guess. */
export function trackKeyframes(fields: Readonly<Record<string, number>>): readonly Keyframe[] {
  const keyframes: Keyframe[] = [];
  if (typeof fields['t_key'] === 'number' && typeof fields['value'] === 'number') {
    keyframes.push({ t_key: fields['t_key'], value: fields['value'] });
  }
  keyframes.sort((a, b) => a.t_key - b.t_key);
  return keyframes;
}

/** The ONE derivation of the timeline's end: the ruler law (`rulerEnd`)
 * over every live track's duration and every keyframe's time — a keyframe
 * beyond the ruler extends it. The ruler and the scrubber read the same
 * number. */
export function timelineEndMs(state: State): number {
  const durations: number[] = [];
  for (const motion of renderMotion(state)) {
    durations.push(motion.duration);
    for (const keyframe of trackKeyframes(state[motion.path] ?? {})) {
      durations.push(keyframe.t_key);
    }
  }
  return rulerEnd(durations);
}

export type KeyframeResult =
  | { readonly kind: 'refusal'; readonly refusal: TimelineRefusal }
  | { readonly kind: 'op'; readonly op: Op }
  | { readonly kind: 'noop' };

/** Place a keyframe: ONE explicit-time op (`t_key` + `value` integer fields)
 * on the track's motion node. A time that is not an integer refuses
 * `edit_timeline_missing_time`; a negative time or a track with no time axis
 * (no live motion) refuses `edit_timeline_bad_time`; re-placing the same
 * keyframe is not an op. */
export function keyframeOp(state: State, trackPath: string, tKey: number, value: number): KeyframeResult {
  if (!Number.isFinite(tKey) || !Number.isInteger(tKey)) {
    return { kind: 'refusal', refusal: { rule: TIMELINE_REFUSALS.missingTime, path: trackPath } };
  }
  if (tKey < 0 || parseMotion(trackPath, state[trackPath] ?? {}) === null) {
    return { kind: 'refusal', refusal: { rule: TIMELINE_REFUSALS.badTime, path: trackPath } };
  }
  const live = state[trackPath] ?? {};
  const prior = trackKeyframes(live)[0];
  if (prior !== undefined && prior.t_key === tKey && prior.value === value) {
    return { kind: 'noop' };
  }
  const roundedValue = Math.round(value);
  return {
    kind: 'op',
    op: {
      id: '',
      name: 'edit:keyframe',
      fwd: { [trackPath]: { t_key: tKey, value: roundedValue } },
      inv: { [trackPath]: { t_key: prior?.t_key ?? null, value: prior?.value ?? null } },
      from: 0,
      to: 0,
    },
  };
}

/** Add a track: one insert op through the typed motion seam. */
export function addTrackOp(
  state: State,
  target: string,
  start: number,
  end: number,
  duration: number,
  at: number,
  curve: number,
): Op {
  void state;
  return createMotionOp(target, start, end, duration, at, curve);
}

export type RemoveTrackResult =
  | { readonly kind: 'refusal'; readonly refusal: TimelineRefusal }
  | { readonly kind: 'op'; readonly op: Op };

/** Remove a track: one remove op. A track that still carries keyframes
 * refuses by name — the keyframes would be orphaned. */
export function removeTrackOp(state: State, trackPath: string): RemoveTrackResult {
  const fields = state[trackPath] ?? {};
  if (trackKeyframes(fields).length > 0) {
    return { kind: 'refusal', refusal: { rule: TIMELINE_REFUSALS.hasKeyframes, path: trackPath } };
  }
  const invFields: Record<string, number | null> = {};
  const fwdFields: Record<string, null> = {};
  for (const key of ['active', 'start', 'end', 'duration', 'at', 'curve']) {
    fwdFields[key] = null;
    invFields[key] = fields[key] ?? null;
  }
  return {
    kind: 'op',
    op: {
      id: '',
      name: 'edit:remove-track',
      fwd: { [trackPath]: fwdFields },
      inv: { [trackPath]: invFields },
      from: 0,
      to: 0,
    },
  };
}
