//! The Motion page's playback law (workspace 5.4). One toggle, one clock
//! cell, one frame gate — the shell's playback code is a consumption of
//! these derivations, never a second definition of them.

import type { CommandPage } from './commands.ts';

/** The one named cell Play advances. */
export const CLOCK_PATH = 'expr/clock';

/** A document-shaped view of the clock: the grammar's `kind: 3` obligation
 * rides here so a clock-less document's first write is valid. */
export type ClockState = Readonly<Record<string, Readonly<Record<string, number>>>>;

/** The toggle is a value on the dup() copy path: one writer flips it. */
export function togglePlay(playing: boolean): boolean {
  return !playing;
}

/** The clock advances by whole milliseconds only — the document is integer-
 * only, so a fractional frame delta rounds at the boundary, and the clock
 * never goes below zero. */
export function advanceClock(prev: number, deltaMs: number): number {
  return Math.max(0, Math.round(prev + deltaMs));
}

/** The journaled write for a clock tick. The grammar requires `kind: 3` on
 * the node (validate_clock); a tick on a clock-less document must create
 * the node valid, not write a value the grammar refuses on every later
 * commit. Never mutates the input state. */
export function clockFields(state: ClockState, value: number): Record<string, number> {
  return state[CLOCK_PATH]?.['kind'] === 3 ? { value } : { value, kind: 3 };
}

/** The frame loop's gate: time advances only while the Motion page is live
 * and playing — the other two pages cost nothing. */
export function shouldTick(page: CommandPage, playing: boolean): boolean {
  return page === 'motion' && playing;
}
