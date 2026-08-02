//! Read-only query API for timing and log analysis.
//! Computes gesture duration, op stats, inter-op gaps, and writer breakdowns on the fly.

use crate::event::{Event, Writer};
use crate::op::coalesce;
use std::collections::BTreeMap;

/// Timing and volumetric statistics for a writer.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub struct WriterStats {
    pub ops_count: u64,
    pub event_count: u64,
    pub total_duration: u64,
}

/// Statistics for a single coalesced operation.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct OpStats {
    pub id: String,
    pub name: String,
    pub duration: u64,
    pub event_count: u64,
    pub is_gesture: bool,
}

/// Read-only timing and analysis engine. Statically computed, stores no state.
pub struct Analysis;

impl Analysis {
    /// Calculate stats for each coalesced operation in the log.
    #[must_use]
    pub fn per_op_stats(events: &[Event]) -> Vec<OpStats> {
        let ops = coalesce(events);
        ops.iter().map(|op| {
            let first = &events[op.from as usize];
            let last = &events[op.to as usize];
            let duration = last.t.saturating_sub(first.t);
            let event_count = op.to.saturating_sub(op.from) + 1;
            let is_gesture = op.name.starts_with("gesture:");
            OpStats {
                id: op.id.clone(),
                name: op.name.clone(),
                duration,
                event_count,
                is_gesture,
            }
        }).collect()
    }

    /// Calculate inter-op intervals (milliseconds between the end of one op and start of next).
    #[must_use]
    pub fn inter_op_intervals(events: &[Event]) -> Vec<u64> {
        let ops = coalesce(events);
        if ops.len() < 2 {
            return Vec::new();
        }
        let mut intervals = Vec::with_capacity(ops.len() - 1);
        for i in 0..ops.len() - 1 {
            let prev_last = &events[ops[i].to as usize];
            let curr_first = &events[ops[i + 1].from as usize];
            intervals.push(curr_first.t.saturating_sub(prev_last.t));
        }
        intervals
    }

    /// Calculate cumulative statistics grouped by writer.
    #[must_use]
    pub fn per_writer_breakdown(events: &[Event]) -> BTreeMap<Writer, WriterStats> {
        let ops = coalesce(events);
        let mut breakdown = BTreeMap::new();
        
        for writer in [Writer::Human, Writer::Golem, Writer::Import] {
            breakdown.insert(writer, WriterStats::default());
        }

        for op in ops {
            let first = &events[op.from as usize];
            let last = &events[op.to as usize];
            let duration = last.t.saturating_sub(first.t);
            let event_count = op.to.saturating_sub(op.from) + 1;
            
            let stats = breakdown.entry(first.w).or_default();
            stats.ops_count += 1;
            stats.event_count += event_count;
            stats.total_duration += duration;
        }

        breakdown
    }
}
