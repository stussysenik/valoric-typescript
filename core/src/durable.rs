//! The log on disk. Native leg only — wasm32 has no filesystem; the browser
//! persists through the surface seam (Tauri fs commands), not the core.
//!
//! `openspec/changes/durable/tasks.md` is the build order. The file is the
//! v0.1 NDJSON log (`DOCS/FORMAT.md` §1): one canonical record per line,
//! append-only, torn tail skipped and *named* on load. Events are the only
//! durable truth; versions and state are reads of the log and are never
//! persisted (`CLAUDE.md` §2 — no second model of the document).

use std::fs::{File, OpenOptions};
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

use crate::canonical::serialize_log;
use crate::event::{Event, Kind, Payload, Writer};

/// An append-only event log that survives the process. `append` is the only
/// write; `seq` is assigned by the loaded event count, so density survives
/// reload, and concurrent handles converge because every count-and-write
/// sequence holds an exclusive file lock (`File::lock`, flock on unix).
pub struct LogFile {
    path: PathBuf,
    file: File,
    events: Vec<Event>,
    /// Bytes of complete records already absorbed from disk.
    loaded_bytes: u64,
    /// Bytes of the torn tail skipped at open — the load names its blind spot.
    skipped: u64,
}

impl LogFile {
    /// Open (creating if absent) the log at `path`, loading complete records.
    /// A torn tail is skipped, reported via `skipped()`, and cut so the next
    /// append lands on a clean boundary. A corrupt line that is *not* the
    /// final line refuses the open — tampering is refused, never dropped.
    pub fn open(path: impl AsRef<Path>) -> Result<Self, String> {
        let path = path.as_ref();
        let mut file = OpenOptions::new()
            .read(true)
            .append(true)
            .create(true)
            .open(path)
            .map_err(|e| format!("{}: {e}", path.display()))?;

        file.lock().map_err(|e| format!("{}: {e}", path.display()))?;
        let res = (|| -> Result<(Vec<Event>, u64, u64), String> {
            let (events, skipped) = load_records(&mut file)?;
            let len = file
                .metadata()
                .map_err(|e| format!("{}: {e}", path.display()))?
                .len();
            let loaded_bytes = len.saturating_sub(skipped);
            if skipped > 0 {
                file.set_len(loaded_bytes)
                    .map_err(|e| format!("{}: {e}", path.display()))?;
                // The repair is durable before the handle reports `skipped`:
                // a power cut after the cut must not resurrect the torn bytes.
                file.sync_all()
                    .map_err(|e| format!("{}: {e}", path.display()))?;
            }
            Ok((events, skipped, loaded_bytes))
        })();
        file.unlock().map_err(|e| format!("{}: {e}", path.display()))?;
        let (events, skipped, loaded_bytes) = res?;
        Ok(Self { path: path.to_path_buf(), file, events, loaded_bytes, skipped })
    }

    /// Record an event. Returns its `seq`. The count-and-write sequence holds
    /// the file lock, and any lines another handle wrote since our last sync
    /// are absorbed first — so concurrent appenders still yield a dense log.
    pub fn append(&mut self, t: u64, w: Writer, kind: Kind, payload: Payload) -> Result<u64, String> {
        self.file.lock().map_err(|e| e.to_string())?;
        let res = (|| -> Result<u64, String> {
            self.absorb()?;
            let seq = self.events.len() as u64;
            let event = Event { seq, t, w, kind, payload };
            let line = serialize_log(std::slice::from_ref(&event));
            self.file.seek(SeekFrom::End(0)).map_err(|e| e.to_string())?;
            self.file.write_all(line.as_bytes()).map_err(|e| e.to_string())?;
            self.file.flush().map_err(|e| e.to_string())?;
            // The fsync policy: the record is durable when `append` returns —
            // synced to stable storage, not merely flushed to the page cache.
            // What no gate can prove is what the platter does with synced
            // bytes under power loss; that boundary is named, not claimed.
            self.file.sync_all().map_err(|e| e.to_string())?;
            self.events.push(event);
            self.loaded_bytes += line.len() as u64;
            Ok(seq)
        })();
        self.file.unlock().map_err(|e| e.to_string())?;
        res
    }

    /// Absorb complete lines another handle wrote since our last sync.
    /// A torn tail left by a crashed writer is cut, not appended after.
    fn absorb(&mut self) -> Result<(), String> {
        let len = self.file.metadata().map_err(|e| e.to_string())?.len();
        if len == self.loaded_bytes {
            return Ok(());
        }
        if len < self.loaded_bytes {
            return Err("the log file shrank under the log — external mutation".to_owned());
        }
        self.file.seek(SeekFrom::Start(self.loaded_bytes)).map_err(|e| e.to_string())?;
        let mut delta = Vec::new();
        self.file.read_to_end(&mut delta).map_err(|e| e.to_string())?;
        let (incoming, skipped) = parse_records(&delta, self.events.len())?;
        if skipped > 0 {
            let good = delta.len() - skipped;
            let keep = self.loaded_bytes + good as u64;
            self.file.set_len(keep).map_err(|e| e.to_string())?;
            self.loaded_bytes = keep;
        } else {
            self.loaded_bytes += delta.len() as u64;
        }
        self.events.extend(incoming);
        Ok(())
    }

    /// The events, in file order. Read-only — append is the only write.
    #[must_use]
    pub fn events(&self) -> &[Event] {
        &self.events
    }

    /// Bytes of the torn tail skipped and cut at open (0 if the file was whole).
    #[must_use]
    pub fn skipped(&self) -> u64 {
        self.skipped
    }

    #[must_use]
    pub fn len(&self) -> usize {
        self.events.len()
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.events.is_empty()
    }

    #[must_use]
    pub fn path(&self) -> &Path {
        &self.path
    }
}

/// Read the whole file and parse complete NDJSON records.
/// Returns `(events, skipped_bytes)`: `skipped` is the length of a final
/// unterminated line (the torn tail). A corrupt *complete* line refuses.
fn load_records(file: &mut File) -> Result<(Vec<Event>, u64), String> {
    let mut bytes = Vec::new();
    file.seek(SeekFrom::Start(0)).map_err(|e| e.to_string())?;
    file.read_to_end(&mut bytes).map_err(|e| e.to_string())?;
    let (events, skipped) = parse_records(&bytes, 0)?;
    Ok((events, skipped as u64))
}

/// Parse `bytes` as NDJSON records starting at `base_seq`. The final line
/// without a trailing newline is a torn tail: returned as `skipped`, never
/// parsed. A corrupt complete line is an error. `seq` must be dense from
/// `base_seq` — a hand-edited log is refused, not repaired.
fn parse_records(bytes: &[u8], base_seq: usize) -> Result<(Vec<Event>, usize), String> {
    let mut events = Vec::new();
    let mut i = 0usize;
    let mut torn: Option<usize> = None;
    while i < bytes.len() {
        let nl = bytes[i..].iter().position(|b| *b == b'\n');
        let (chunk, next) = match nl {
            Some(pos) => (&bytes[i..i + pos], i + pos + 1),
            None => {
                torn = Some(i);
                break;
            }
        };
        let trimmed = std::str::from_utf8(chunk).map_err(|e| e.to_string())?.trim();
        if !trimmed.is_empty() {
            let json = crate::canonical::parse(trimmed)
                .map_err(|e| format!("line at byte {i}: {e}"))?;
            let event = Event::from_json(&json)
                .map_err(|e| format!("line at byte {i}: {e}"))?;
            if event.seq as usize != base_seq + events.len() {
                return Err(format!(
                    "line at byte {i}: seq discontinuity — expected {}, found {}",
                    base_seq + events.len(),
                    event.seq
                ));
            }
            events.push(event);
        }
        i = next;
    }
    let skipped = match torn {
        Some(start) if !bytes[start..].iter().all(|b| b.is_ascii_whitespace()) => {
            bytes.len() - start
        }
        _ => 0,
    };
    Ok((events, skipped))
}
