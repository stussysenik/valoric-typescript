//! The rung-03 motion runtime (openspec/changes/rung-03): Play advances the
//! clock and a playhead drag scrubs it — both journal clock ops through the
//! closed seam, gated before append, refused by name with zero bytes. The
//! frame readback is evalAt(state, path, clock) — the core's pinned
//! evaluation, never a second easing implementation. The timeline the app
//! draws is a read of the document's motion nodes. Pure: no DOM, no rAF —
//! the host wires frames to tickTo/seek, the node leg drives them directly.

import {
  HistoryEngine,
  LogEngine,
  evalAt,
  validateOpAgainstState,
  type Op,
  type Refusal,
  type State,
} from '../../ts/canvas/binding.ts';
import { journalOp } from '../../ts/journal.ts';
import { renderMotion, updateMotionOp, type Motion } from '../../ts/motion/index.ts';
import { HERO_MOTION_PATH } from './document.ts';

/** The clock's journaled fields: the grammar requires `kind: 3` on the node
 * (validate_clock); a write on a clock-less document must create the node
 * valid, not write a value the grammar refuses on every later commit (T23).
 * The inverse restores the prior value and restores an absent kind. */
function clockOp(state: State, value: number): Op {
  const live = state['expr/clock'] ?? {};
  const inv: Record<string, number | null> = { value: live['value'] ?? null };
  if (live['kind'] === 3) {
    return {
      id: '',
      name: 'clock:set',
      fwd: { 'expr/clock': { value } },
      inv: { 'expr/clock': inv },
      from: 0,
      to: 0,
    };
  }
  return {
    id: '',
    name: 'clock:set',
    fwd: { 'expr/clock': { value, kind: 3 } },
    inv: { 'expr/clock': { ...inv, kind: null } },
    from: 0,
    to: 0,
  };
}

/** The document's clock read — zero on a clock-less doc. */
export function clockAt(state: State): number {
  return state['expr/clock']?.['value'] ?? 0;
}

/** The frame readback: the core's pinned evaluation at the same clock. */
export function frameReadback(state: State, clock: number): number {
  return evalAt(state, HERO_MOTION_PATH, clock);
}

/** The timeline the app draws: a read of the document's motion nodes. */
export function heroTimeline(state: State): readonly Motion[] {
  return renderMotion(state);
}

/** The journal a Play frame tick or a playhead drag: one clock gesture,
 * gated before append. A negative playhead is outside the pinned set and is
 * refused by name (invalid_motion_at, zero bytes). */
export function tickTo(log: LogEngine, hist: HistoryEngine, clock: number): Refusal | null {
  if (clock < 0) {
    return { rule: 'invalid_motion_at', path: 'expr/clock' };
  }
  const state = hist.state();
  const op = clockOp(state, Math.round(clock));
  const refusal = validateOpAgainstState(state, op);
  if (refusal !== null) return refusal;
  journalOp(log, 'human', op);
  hist.commit(op.name, op);
  return null;
}

/** A playhead drag: the same gated clock write as a tick. */
export function seek(log: LogEngine, hist: HistoryEngine, clock: number): Refusal | null {
  return tickTo(log, hist, clock);
}

/** A typed motion-token write (trigger `at`, duration, curve, end, start)
 * through the closed seam: a patch that changes nothing is not an op, and an
 * out-of-set token is refused by name with zero bytes. */
export function updateMotionTokens(
  log: LogEngine,
  hist: HistoryEngine,
  patch: Readonly<Partial<Record<'active' | 'start' | 'end' | 'duration' | 'at' | 'curve', number>>>,
): { readonly refusal: Refusal | null; readonly op: Op | null } {
  const state = hist.state();
  const op = updateMotionOp(state, HERO_MOTION_PATH, patch);
  if (op === null) return { refusal: null, op: null };
  const refusal = validateOpAgainstState(state, op);
  if (refusal !== null) return { refusal, op };
  journalOp(log, 'human', op);
  hist.commit(op.name, op);
  return { refusal: null, op };
}

/** One undo, journaled as a w:"human" write — the DAG's undo is a first-class
 * read of the log, never a stack bolted onto a mutable store. */
export function undoOne(log: LogEngine, hist: HistoryEngine): Op | null {
  const undone = hist.undo();
  if (undone === null) return null;
  journalOp(log, 'human', undone);
  return undone;
}
