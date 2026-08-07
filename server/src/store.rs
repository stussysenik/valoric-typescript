//! One project's canonical v0.1.0 log at `<store>/<project>.log`. The only
//! write is an atomic replace (tmp + rename), and the file is always a
//! ledger any reader can parse — no sync code needed to read a relay's store.
//!
//! The relay serves one sync at a time (tasks.md 2.1: one connection at a
//! time) — the socket shell is single-threaded, so there is one writer per
//! file by construction.

use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use valoric_core::{parse_log, serialize_log, Event};

#[derive(Clone)]
pub struct RelayStore {
    root: PathBuf,
}

impl RelayStore {
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into() }
    }

    fn file(&self, project: &str) -> PathBuf {
        self.root.join(format!("{project}.log"))
    }

    /// The stored log, or the empty log when the project is unknown. A torn
    /// tail (a crash mid-write) is skipped per DOCS/FORMAT.md §1 — the next
    /// merge replaces the file with canonical bytes.
    pub fn load(&self, project: &str) -> Vec<Event> {
        let path = self.file(project);
        match fs::read(&path) {
            Ok(bytes) => parse_log(&String::from_utf8_lossy(&bytes)),
            Err(_) => Vec::new(),
        }
    }

    /// The stored log when the project is known; None when the relay does not
    /// hold it. Read-only — the clone path never writes. Same torn-tail law
    /// as `load` (a crash mid-write is skipped, the next merge replaces it).
    pub fn read(&self, project: &str) -> Option<Vec<Event>> {
        let path = self.file(project);
        let bytes = fs::read(&path).ok()?;
        Some(parse_log(&String::from_utf8_lossy(&bytes)))
    }

    /// Atomic replace: write a temp file beside the live one, then rename
    /// over it. The store directory is created on demand.
    pub fn replace(&self, project: &str, events: &[Event]) -> io::Result<()> {
        fs::create_dir_all(&self.root)?;
        let tmp = self.root.join(format!("{project}.log.tmp"));
        let live = self.file(project);
        fs::write(&tmp, serialize_log(events))?;
        fs::rename(&tmp, &live)
    }

    /// The store root — tests read store files the way a ledger reader would.
    pub fn root(&self) -> &Path {
        &self.root
    }
}
