//! tasks.md §5 — the timing strip. A pure read: every value comes from the core's
//! analysis query over the log. Nothing is stored; rendering the strip appends nothing.

import { analyzeEvents } from './binding.ts';

export interface TimingMetrics {
  readonly totalOps: number;
  readonly gestureDurationsMs: readonly number[];
  readonly eventsPerOp: readonly number[];
  readonly interOpIntervalsMs: readonly number[];
}

/**
 * Derive the strip metrics from a log string. `interOpIntervalsMs` has
 * `totalOps - 1` entries; a single-op log reports an empty interval list.
 */
export function renderTimingStrip(logStr: string): TimingMetrics {
  const analysis = analyzeEvents(logStr);
  return {
    totalOps: analysis.op_stats.length,
    gestureDurationsMs: analysis.op_stats.map((op) => op.duration),
    eventsPerOp: analysis.op_stats.map((op) => op.event_count),
    interOpIntervalsMs: analysis.inter_op_intervals,
  };
}

export interface TimingStripRow {
  readonly name: string;
  readonly duration: number;
  readonly events: number;
}

export interface TimingStripData {
  readonly rows: readonly TimingStripRow[];
  readonly lastGap: number;
  readonly eventCount: number;
  readonly opsCount: number;
}

export function timingStrip(logNdjson: string): TimingStripData {
  const analysis = analyzeEvents(logNdjson);
  const rows: TimingStripRow[] = analysis.op_stats.map((op) => ({
    name: op.name,
    duration: op.duration,
    events: op.event_count,
  }));
  const lastGap = analysis.inter_op_intervals.length > 0
    ? (analysis.inter_op_intervals.at(-1) ?? NaN)
    : NaN;

  const eventCount = Object.values(analysis.per_writer_breakdown).reduce(
    (acc, w) => acc + w.event_count,
    0,
  );

  return {
    rows,
    lastGap,
    eventCount,
    opsCount: analysis.op_stats.length,
  };
}

