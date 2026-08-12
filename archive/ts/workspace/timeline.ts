//! The timeline dock's token surface and pure derivations (workspace 5.3).
//! One token source for the panel's bounds and one ruler derivation, so the
//! DOM, the resize grip and the unit gate cannot drift apart.

/** The dock's bounds and the lattice it snaps to. min > 0, max > min, both
 * on the lattice — asserted by ts/workspace/test-timeline.ts. */
export const timelineTokens = { min: 96, max: 320, unit: 8 } as const;

/** The ruler's time floor: never shorter than this, even with no tracks. */
export const RULER_FLOOR_MS = 5000;
export const RULER_STEP_MS = 100;
export const RULER_MAJOR_MS = 500;

/** The ruler's end: the floor, or the longest track's duration, whichever
 * is later — a track longer than the ruler is a ruler too short. */
export function rulerEnd(durations: readonly number[]): number {
  return Math.max(RULER_FLOOR_MS, ...durations);
}

/** The ruler's ticks: real time values from 0 to the end on a fixed step,
 * every `RULER_MAJOR_MS` tick flagged as a major. */
export function rulerTicks(end: number): readonly { readonly at: number; readonly major: boolean }[] {
  const ticks: { at: number; major: boolean }[] = [];
  for (let at = 0; at <= end; at += RULER_STEP_MS) {
    ticks.push({ at, major: at % RULER_MAJOR_MS === 0 });
  }
  return ticks;
}

/** The dock's height law: snap to the lattice, then clamp to the tokens —
 * a drag to zero must floor at min, a drag past the window must stop at max. */
export function clampTimelineHeight(height: number, min: number, max: number, unit: number): number {
  const snapped = Math.round(height / unit) * unit;
  return Math.min(max, Math.max(min, snapped));
}
