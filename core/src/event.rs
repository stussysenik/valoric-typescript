//! The recorded event. Integers only — floats are unrepresentable by construction.

use std::collections::BTreeMap;

/// Who wrote the event. Human edit, model proposal, and import commit through the
/// same path; only this tag distinguishes them.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Writer {
    Human,
    Golem,
    Import,
}

impl Writer {
    /// The wire spelling. Stable — it is part of the serialized format.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Human => "human",
            Self::Golem => "golem",
            Self::Import => "import",
        }
    }
}

/// The closed set of event kinds. `Mark` is the only coalescing break (§4).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    /// A write to the payload's path.
    Set,
    /// Gesture opened — pointer-down.
    MarkOpen,
    /// Gesture closed — pointer-up.
    MarkClose,
}

impl Kind {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Set => "set",
            Self::MarkOpen => "mark_open",
            Self::MarkClose => "mark_close",
        }
    }

    #[must_use]
    pub const fn is_mark(self) -> bool {
        matches!(self, Self::MarkOpen | Self::MarkClose)
    }
}

/// What the event says, addressed to a path. Fields are `i64` and the map is sorted,
/// so a payload has exactly one canonical spelling (§7).
#[derive(Clone, Debug, PartialEq, Eq, Default)]
pub struct Payload {
    pub path: String,
    pub fields: BTreeMap<String, i64>,
}

impl Payload {
    #[must_use]
    pub fn at(path: &str) -> Self {
        Self { path: path.to_owned(), fields: BTreeMap::new() }
    }

    #[must_use]
    pub fn with(mut self, key: &str, value: i64) -> Self {
        self.fields.insert(key.to_owned(), value);
        self
    }
}

/// One recorded fact. `t` is injected wall-clock ms and is never read by the fold.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Event {
    pub seq: u64,
    pub t: u64,
    pub w: Writer,
    pub kind: Kind,
    pub payload: Payload,
}
