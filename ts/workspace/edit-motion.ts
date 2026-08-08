//! edit-motion — the scrubber and speed control (edit wave lane 7).
//!
//! The falsifiable claim: the Motion page's toolbar carries a scrubber and
//! a speed control; scrubbing journals one `mark_open..set{t}..mark_close`
//! gesture on the clock cell, and the speed control journals one typed op
//! — both undoable, both refusals by name. The playback state is a
//! projection of the clock cell (ts/workspace/play.ts's CLOCK_PATH), never
//! a second timer the fold cannot see.
//!
//! THE SPEED SCALE (stated): one spelling — integer millis per second on
//! the closed set [250, 500, 1000, 2000] (0.25/0.5/1/2×). A value outside
//! the set refuses `edit_motion_bad_speed` before any append. A scrub
//! beyond the timeline's end — or before zero — refuses
//! `edit_motion_scrub_out_of_range`. Both refusals append zero bytes.

import type { Kind, State } from '../index.ts';

export const REFUSAL_SCRUB_OUT_OF_RANGE = 'edit_motion_scrub_out_of_range';
export const REFUSAL_BAD_SPEED = 'edit_motion_bad_speed';

/** The one named cell Play advances (ts/workspace/play.ts). */
export const CLOCK_PATH = 'expr/clock';

/** The closed speed set: integer millis per second. */
export const SPEEDS: readonly number[] = [250, 500, 1000, 2000];

/** The append → coalesce → commit path the shell wires. */
export interface MotionSeam {
  readonly append: (kind: Kind, path: string, fields: Readonly<Record<string, number | null>>) => void;
  readonly settle: (path: string) => void;
}

/** The journaled write for the clock cell: the grammar's `kind: 3`
 *  obligation rides on the first write (play.ts's clockFields law). */
function clockFields(state: State, value: number): Record<string, number> {
  return state[CLOCK_PATH]?.['kind'] === 3 ? { value } : { value, kind: 3 };
}

/** A scrub drag: one clock gesture on the clock cell. `end` is the
 *  timeline's ruler end. Returns the refusal name, or null when the scrub
 *  landed. Zero bytes on refusal. */
export function scrub(state: State, seam: MotionSeam, end: number, t: number): string | null {
  const time = Math.round(t);
  if (time < 0 || time > end) return REFUSAL_SCRUB_OUT_OF_RANGE;
  seam.append('mark_open', CLOCK_PATH, {});
  seam.append('set', CLOCK_PATH, clockFields(state, time));
  seam.append('mark_close', CLOCK_PATH, {});
  seam.settle(CLOCK_PATH);
  return null;
}

/** The speed control: one typed op on the closed set. Returns the refusal
 *  name, or null when the speed landed. Zero bytes on refusal. */
export function setSpeed(state: State, seam: MotionSeam, speed: number): string | null {
  if (!SPEEDS.includes(speed)) return REFUSAL_BAD_SPEED;
  seam.append('mark_open', CLOCK_PATH, {});
  seam.append('set', CLOCK_PATH, { ...clockFields(state, state[CLOCK_PATH]?.['value'] ?? 0), speed });
  seam.append('mark_close', CLOCK_PATH, {});
  seam.settle(CLOCK_PATH);
  return null;
}
