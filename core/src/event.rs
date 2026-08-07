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
    /// Deletes the named fields at the payload's path; an empty field map
    /// deletes the whole node (removal, openspec/changes/removal).
    Remove,
}

impl Kind {
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::Set => "set",
            Self::MarkOpen => "mark_open",
            Self::MarkClose => "mark_close",
            Self::Remove => "remove",
        }
    }

    #[must_use]
    pub const fn is_mark(self) -> bool {
        matches!(self, Self::MarkOpen | Self::MarkClose)
    }
}

/// What the event says, addressed to a path. Fields are `Option<i64>` — a value
/// on a `set`, an absence on a `remove` — and the map is sorted, so a payload
/// has exactly one canonical spelling (§7).
#[derive(Clone, Debug, PartialEq, Eq, Default)]
pub struct Payload {
    pub path: String,
    pub fields: BTreeMap<String, Option<i64>>,
}

impl Payload {
    #[must_use]
    pub fn at(path: &str) -> Self {
        Self { path: path.to_owned(), fields: BTreeMap::new() }
    }

    #[must_use]
    pub fn with(mut self, key: &str, value: i64) -> Self {
        self.fields.insert(key.to_owned(), Some(value));
        self
    }

    #[must_use]
    pub fn absent(mut self, key: &str) -> Self {
        self.fields.insert(key.to_owned(), None);
        self
    }

    /// The kind law (DOCS/FORMAT.md §5): a `set` carries only values, a
    /// `remove` only absences (or an empty map — the whole node). Enforced at
    /// every boundary that constructs an event, so downstream code can trust
    /// the shape it reads.
    pub fn check(&self, kind: Kind) -> Result<(), String> {
        match kind {
            Kind::Set => {
                for (key, value) in &self.fields {
                    if value.is_none() {
                        return Err(format!("Field '{key}' must be an integer on a 'set'"));
                    }
                }
            }
            Kind::Remove => {
                for (key, value) in &self.fields {
                    if value.is_some() {
                        return Err(format!("Field '{key}' must be null on a 'remove'"));
                    }
                }
            }
            Kind::MarkOpen | Kind::MarkClose => {}
        }
        Ok(())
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
