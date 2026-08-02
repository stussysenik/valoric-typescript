//! The append-only log. `append` is the only write.

use crate::event::{Event, Kind, Payload, Writer};

/// A log of events. Sequence numbers are assigned here, so a dense monotonic `seq` is
/// a property of the structure rather than a caller's discipline.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Log {
    events: Vec<Event>,
}

impl Log {
    #[must_use]
    pub const fn new() -> Self {
        Self { events: Vec::new() }
    }

    /// Record an event. Returns its `seq`. There is no other write.
    pub fn append(&mut self, t: u64, w: Writer, kind: Kind, payload: Payload) -> u64 {
        let seq = self.events.len() as u64;
        self.events.push(Event { seq, t, w, kind, payload });
        seq
    }

    #[must_use]
    pub fn events(&self) -> &[Event] {
        &self.events
    }

    #[must_use]
    pub fn len(&self) -> usize {
        self.events.len()
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.events.is_empty()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn seq_is_dense_and_monotonic_across_writers() {
        let writers = [Writer::Human, Writer::Golem, Writer::Import];
        let mut log = Log::new();
        for i in 0..1000_u64 {
            let w = writers[(i % 3) as usize];
            log.append(9_999 - i, w, Kind::Set, Payload::at("a").with("v", i as i64));
        }

        assert_eq!(log.len(), 1000);
        for (i, e) in log.events().iter().enumerate() {
            assert_eq!(e.seq, i as u64, "seq is dense and monotonic from 0");
        }
    }

    #[test]
    fn append_returns_the_assigned_seq() {
        let mut log = Log::new();
        assert_eq!(log.append(1, Writer::Human, Kind::MarkOpen, Payload::at("a")), 0);
        assert_eq!(log.append(2, Writer::Human, Kind::MarkClose, Payload::at("a")), 1);
    }

    #[test]
    fn a_caller_cannot_reach_the_events_to_change_them() {
        let mut log = Log::new();
        log.append(1, Writer::Human, Kind::Set, Payload::at("a").with("x", 1));
        let before = log.events().to_vec();
        // The only handle a caller holds is a shared slice.
        let borrowed: &[Event] = log.events();
        assert_eq!(borrowed, before.as_slice());
    }
}
