//! ts/workspace/read-timing.ts — the READ series lane 2 (openspec/changes/read
//! specs/read-timing/spec.md, VISION §5): the gesture/timing read. The log
//! answers, as a pure query, how long a gesture took, how many events became
//! one op, and where the session stalled — every number derived from logged
//! t's, never estimated. The fold never reads t (T5); this read sits beside
//! the fold, so it can never drift from the document.
//!
//! Refusals by name: read_timing_unanalyzable (a log the analysis seam refuses
//! — the seam is the ONE analyzer, never re-derived); the lint refusals
//! read_invented_metric and read_second_history (a metric not derived from
//! logged t's; a second history stored in the shell) guard the panel layer.
//! This module derives or refuses by name — it never estimates.

import { analyzeEvents, RefusalError } from '../canvas/binding.ts';
import type { AnalysisResult } from '../index.ts';

/** A stall is an inter-op t gap at least this many times the median gap.
 *  The multiple is a module constant — printed, never hidden. */
export const STALL_MULTIPLE = 5;

export interface TimingOp {
  readonly id: string;
  readonly name: string;
  readonly eventCount: number;
  readonly durationMs: number;
  readonly isGesture: boolean;
}

export interface Stall {
  /** The op whose last event opens the stalled gap. */
  readonly after: string;
  /** The op whose first event closes the stalled gap. */
  readonly before: string;
  /** The stall's actual gap, printed with its threshold. */
  readonly gapMs: number;
  /** STALL_MULTIPLE * medianGapMs — the printed threshold. */
  readonly thresholdMs: number;
  /** The gap's multiple of the median, printed with it. */
  readonly multiple: number;
}

export interface TimingRead {
  readonly ops: readonly TimingOp[];
  readonly stalls: readonly Stall[];
  readonly medianGapMs: number;
  /** The stated multiple — module constant, printed. */
  readonly stallMultiple: number;
  readonly stallThresholdMs: number;
  /** "no stalls" when measured empty, or the stall count with its numbers. */
  readonly summary: string;
}

function medianOf(sortedGaps: readonly number[]): number {
  if (sortedGaps.length === 0) return 0;
  const mid = Math.floor(sortedGaps.length / 2);
  if (sortedGaps.length % 2 === 1) return sortedGaps[mid]!;
  return (sortedGaps[mid - 1]! + sortedGaps[mid]!) / 2;
}

/** The timing read: per-op stats and stall gaps through the analysis seam.
 *  Pure and deterministic — no wall-clock read at query time. */
export function readTiming(logStr: string): TimingRead {
  let analysis: AnalysisResult;
  try {
    analysis = analyzeEvents(logStr);
  } catch {
    // The analysis seam's guard (analysis_unordered_log, the strict-parse
    // refusals) is the one analyzer — the read never re-derives it.
    throw new RefusalError({ rule: 'read_timing_unanalyzable', path: '' });
  }

  // The stall gaps are the seam's inter-op intervals — the t gaps between the
  // end of one op and the start of the next. Within a gesture the journal law
  // writes one t, so the seam's interval is the honest stall signal, and the
  // seam is the ONE analyzer the read is forbidden to re-derive.
  const intervals = analysis.inter_op_intervals;
  const medianGapMs = medianOf(intervals.toSorted((a, b) => a - b));
  const stallThresholdMs = STALL_MULTIPLE * medianGapMs;

  const ops = analysis.op_stats.map((op) => ({
    id: op.id,
    name: op.name,
    eventCount: op.event_count,
    durationMs: op.duration,
    isGesture: op.is_gesture,
  }));

  const stalls: Stall[] = [];
  for (let i = 1; i < ops.length; i++) {
    const gap = intervals[i - 1]!;
    if (gap > 0 && gap >= stallThresholdMs) {
      stalls.push({
        after: ops[i - 1]!.name,
        before: ops[i]!.name,
        gapMs: gap,
        thresholdMs: stallThresholdMs,
        multiple: medianGapMs === 0 ? 0 : Math.round((gap / medianGapMs) * 10) / 10,
      });
    }
  }

  const summary =
    stalls.length === 0
      ? `no stalls — ${ops.length} ops, median gap ${medianGapMs}ms, threshold ${stallThresholdMs}ms`
      : `${stalls.length} stall(s) — ${ops.length} ops, median gap ${medianGapMs}ms, threshold ${stallThresholdMs}ms`;

  return {
    ops,
    stalls,
    medianGapMs,
    stallMultiple: STALL_MULTIPLE,
    stallThresholdMs: stallThresholdMs,
    summary,
  };
}

/** The panel's print: the derived numbers, never a paraphrase. */
export function formatTiming(read: TimingRead): string {
  const lines = read.ops.map(
    (op) => `op ${op.name}: ${op.eventCount} events, ${op.durationMs}ms${op.isGesture ? ' (gesture)' : ''}`,
  );
  for (const stall of read.stalls) {
    lines.push(
      `STALL between ${stall.after} and ${stall.before}: ${stall.gapMs}ms gap — ${stall.multiple}x the ${read.medianGapMs}ms median (threshold ${read.stallThresholdMs}ms, ${read.stallMultiple}x)`,
    );
  }
  if (read.stalls.length === 0) lines.push('no stalls');
  lines.push(`timing read: ${read.summary}`);
  return lines.join('\n');
}
