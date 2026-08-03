//! The merge law (v1.0.0): two offline machines converge without a server.
//!
//! Pure and deterministic. The union of two logs is sorted by the event's
//! recorded data — `(t, w, kind, canonical payload)` — never by arrival order,
//! caller order, or a wall clock (`t` is data already recorded). `seq` is
//! density, not identity (T12): copies whose content matches are one event,
//! and the merged log is renumbered densely from 0. `merge(a,b)` is therefore
//! byte-identical to `merge(b,a)`, `merge` is idempotent and associative, and
//! the fold reads the merged log exactly as it reads any log: `fold(merged)`.

use crate::canonical::serialize;
use crate::event::Event;

/// The event's identity across machines: the recorded data, sans local `seq`.
/// `Payload::to_json` is canonical (sorted map), so two payloads are equal
/// here exactly when their recorded bytes are equal.
fn content_key(event: &Event) -> (u64, &'static str, &'static str, String) {
    (event.t, event.w.as_str(), event.kind.as_str(), serialize(&event.payload.to_json()))
}

/// Merge two logs into one canonical log. The union is sorted by
/// `(t, w, kind, payload)` with `seq` breaking ties among content-identical
/// copies (smallest first — order-independent), deduped by content, and
/// renumbered densely from 0.
#[must_use]
pub fn merge(a: &[Event], b: &[Event]) -> Vec<Event> {
    let mut union: Vec<(_, Event)> = a
        .iter()
        .chain(b.iter())
        .map(|e| (content_key(e), e.clone()))
        .collect();
    union.sort_by(|x, y| x.0.cmp(&y.0).then_with(|| x.1.seq.cmp(&y.1.seq)));
    union.dedup_by(|x, y| x.0 == y.0);
    let mut out: Vec<Event> = union.into_iter().map(|(_, e)| e).collect();
    for (i, event) in out.iter_mut().enumerate() {
        event.seq = i as u64;
    }
    out
}
