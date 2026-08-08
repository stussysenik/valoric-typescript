//! The hot-reload frame gate's read (VISION §11.1, FIGMA-VS-VALORIC §4):
//! the device frame is a pure projection of the log — one fold, one render,
//! one responsive resolve at the three falsifier widths (320/768/1440px),
//! with the status strip's event/op counts read from the same bytes. No
//! second model: this module composes the existing pure reads
//! (fold/render/resolve) and re-implements none of them. A refusal is
//! responsive.ts's refusal, named and byte-neutral. What no gate ran — a
//! real browser at real size with live counts — stays NOT PROVEN, printed
//! by the gate's runner, never implied by this module.

import { canonicalizeLog, coalesceEvents, foldEvents } from '../canvas/binding.ts';
import { renderScene } from '../canvas/render.ts';
import { resolveResponsiveScene, type ResponsiveResult } from './responsive.ts';

/** The falsifier widths (product-horizon: one fixture readable at 320/768/1440). */
export const VIEWPORTS: readonly number[] = [320, 768, 1440];

/** The status strip's fact (mvp spec): the log's live event and op counts,
 * recomputed on every render. The canonical line count is the event count —
 * a torn trailing line never counts (the store's law, DOCS/FORMAT.md §1). */
export interface LiveCounts {
  readonly events: number;
  readonly ops: number;
}

/** One log, three widths: the frame and its counts in the same breath. */
export interface HotFrame {
  readonly counts: LiveCounts;
  /** One projection per VIEWPORTS entry, from the same fold. */
  readonly frames: readonly ResponsiveResult[];
}

function lineCount(canonical: string): number {
  return canonical === '' ? 0 : canonical.split('\n').filter((line) => line !== '').length;
}

/** The status readout's fact, derived from the log bytes. The same shapes
 * the face reads at shell.ts:2328 (`log.len()` events, the coalesced op
 * count) — one fact, two spellings of the same bytes. */
export function liveCounts(logStr: string): LiveCounts {
  const canonical = canonicalizeLog(logStr);
  return { events: lineCount(canonical), ops: coalesceEvents(canonical).length };
}

/** The frame at one width: canonicalize, fold, render, resolve — one read,
 * byte-deterministic for identical bytes. A refusal is responsive.ts's own
 * rule and path; this read changes no log and keeps no hidden state. */
export function projectFrame(logStr: string, width: number): ResponsiveResult {
  const state = foldEvents(canonicalizeLog(logStr));
  return resolveResponsiveScene(renderScene(state), state, width);
}

/** The frame at every falsifier width from one fold, with the live counts —
 * the projection a settled edit re-derives in the same breath (mvp spec:
 * "the status readout increments the event count in the same pass"). */
export function projectFrames(logStr: string): HotFrame {
  const canonical = canonicalizeLog(logStr);
  const state = foldEvents(canonical);
  const scene = renderScene(state);
  return {
    counts: { events: lineCount(canonical), ops: coalesceEvents(canonical).length },
    frames: VIEWPORTS.map((width) => resolveResponsiveScene(scene, state, width)),
  };
}
