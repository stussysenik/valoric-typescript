//! One project's canonical v0.1.0 log at `<store>/<project>.log`. The only
//! write is an atomic replace (tmp + rename), and the file is always a
//! ledger any reader can parse — no sync code needed to read a relay's store.
//!
//! The relay serves one sync at a time (spec: "no concurrent access to a
//! project's file"). The axum shell serves connections concurrently, so the
//! read-modify-write is serialized twice: by a per-store lock for syncs within
//! one instance, and by an exclusive flock on `<project>.lock` for instances
//! sharing one store directory — the tmp path is shared state between
//! instances, so two stores on one root must also queue. The lock file is
//! never renamed; flock is per open-file-description, so a rename of the live
//! file cannot leak the lock.

use std::fs::OpenOptions;
use std::fs;
use std::io;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use valoric_core::{fold, merge, parse_log, serialize_log, validate_state, Event};

#[derive(Clone)]
pub struct RelayStore {
    root: PathBuf,
    sync_lock: Arc<Mutex<()>>,
}

impl RelayStore {
    pub fn new(root: impl Into<PathBuf>) -> Self {
        Self { root: root.into(), sync_lock: Arc::new(Mutex::new(())) }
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

    /// The exclusive cross-instance lock for one project's tmp + rename. The
    /// lock file is a lock, never data: it is created on demand and never
    /// renamed, so flock (per open-file-description) cannot be leaked by a
    /// rename of the live file.
    fn project_lock(&self, project: &str) -> io::Result<fs::File> {
        fs::create_dir_all(&self.root)?;
        let path = self.root.join(format!("{project}.lock"));
        let file = OpenOptions::new().create(true).read(true).write(true).truncate(false).open(path)?;
        file.lock()?;
        Ok(file)
    }

    /// Write the tmp file beside the live one and rename over it. Caller
    /// holds the project lock — the tmp path is shared state between store
    /// instances, and rename is only safe for one writer at a time. The tmp
    /// is synced before the rename publishes it and the directory after, so
    /// a power cut after `replace`/`sync` returns cannot resurrect the old
    /// file or surface a torn one — the platter boundary is the one thing no
    /// gate can observe, and it is named, not claimed.
    fn write_atomic(&self, project: &str, events: &[Event]) -> io::Result<()> {
        let tmp = self.root.join(format!("{project}.log.tmp"));
        {
            let mut file = fs::File::create(&tmp)?;
            file.write_all(serialize_log(events).as_bytes())?;
            file.sync_all()?;
        }
        fs::rename(&tmp, self.file(project))?;
        fs::File::open(&self.root)?.sync_all()
    }

    /// Atomic replace: write a temp file beside the live one, then rename
    /// over it, under the project lock. The store directory is created on
    /// demand.
    pub fn replace(&self, project: &str, events: &[Event]) -> io::Result<()> {
        let lock = self.project_lock(project)?;
        let res = self.write_atomic(project, events);
        lock.unlock()?;
        res
    }

    /// One sync, serialized (spec: one connection at a time): load the
    /// stored log, merge, and atomically replace under one guard. The per-store
    /// mutex queues syncs within an instance; the project flock queues
    /// instances sharing a store root — the load, the merge, and the replace
    /// happen under the same flock, so a merged log is never written over a
    /// log that landed after the load, and no event is lost to a
    /// last-rename-wins race.
    ///
    /// FINDING B (PM-03, server seam): a merge that would fold to a document
    /// the commit path refuses is refused by name (`merge_refused`,
    /// byte-neutral, zero bytes written) — the core seam (relay_sync) applies
    /// the same law; the server must not bypass it by calling merge directly.
    pub fn sync(&self, project: &str, received: &[Event]) -> io::Result<Vec<Event>> {
        let _guard = self.sync_lock.lock().map_err(|_| io::Error::other("relay store lock poisoned"))?;
        let lock = self.project_lock(project)?;
        let res = (|| -> io::Result<Vec<Event>> {
            let merged = merge(&self.load(project), received);
            if let Err(refusal) = validate_state(&fold(&merged)) {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidData,
                    format!("merge_refused: {}: {}", refusal.path, refusal.rule),
                ));
            }
            self.write_atomic(project, &merged)?;
            Ok(merged)
        })();
        lock.unlock()?;
        res
    }

    /// The store root — tests read store files the way a ledger reader would.
    pub fn root(&self) -> &Path {
        &self.root
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicU32, Ordering};

    use valoric_core::{fold, Kind, Payload, Writer};

    use super::*;

    static NEXT: AtomicU32 = AtomicU32::new(0);

    fn fresh_root(tag: &str) -> PathBuf {
        let n = NEXT.fetch_add(1, Ordering::Relaxed);
        let root = std::env::temp_dir()
            .join(format!("valoric-store-race-{}-{tag}-{n}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        root
    }

    fn events(base: u64, tag: &str) -> Vec<Event> {
        (0..4)
            .map(|i| Event {
                seq: base + i,
                t: 1_000,
                w: Writer::Human,
                kind: Kind::Set,
                payload: Payload::at(&format!("{tag}/box/{i}")).with("x", i as i64),
            })
            .collect()
    }

    /// Red-first: two store instances on one root (two relay processes
    /// sharing a store directory) must not lose a sync. Each instance's
    /// `sync_lock` serializes only its own syncs; the shared tmp path is
    /// store-instance-agnostic state, so one rename consumes the other's tmp
    /// (ENOENT) or one merged log silently overwrites the other's.
    #[test]
    fn two_stores_on_one_root_lose_no_sync() {
        for round in 0..32 {
            let root = fresh_root("two-stores");
            let a = RelayStore::new(&root);
            let b = RelayStore::new(&root);
            let ea = events(0, "a");
            let eb = events(100, "b");
            let (ra, rb) = std::thread::scope(|s| {
                let ja = s.spawn(|| a.sync("p", &ea));
                let jb = s.spawn(|| b.sync("p", &eb));
                (ja.join().unwrap(), jb.join().unwrap())
            });
            ra.unwrap_or_else(|e| panic!("round {round}: store A's sync must succeed: {e}"));
            rb.unwrap_or_else(|e| panic!("round {round}: store B's sync must succeed: {e}"));
            let final_log = a.load("p");
            let mut union = ea.clone();
            union.extend(eb.clone());
            assert_eq!(
                final_log.len(),
                union.len(),
                "round {round}: both syncs' events must be stored, not overwritten"
            );
            assert_eq!(
                fold(&final_log).canonical(),
                fold(&union).canonical(),
                "round {round}: the stored log must fold to the union of both syncs"
            );
        }
    }

    /// The complete-prefix oracle for a torn store file, written independently
    /// of `parse_log`'s loop: split on newlines; a final chunk without a
    /// trailing newline counts when it parses whole (the crash happened after
    /// the record's last byte); the first unparseable chunk is the crash cut.
    fn expected_prefix(bytes: &[u8]) -> Vec<Event> {
        let text = String::from_utf8_lossy(bytes);
        let mut events = Vec::new();
        for line in text.split('\n') {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            match valoric_core::canonical::parse(trimmed).and_then(|json| Event::from_json(&json)) {
                Ok(event) => events.push(event),
                Err(_) => break,
            }
        }
        events
    }

    /// Power-loss property for the relay store: a store file truncated at ANY
    /// byte offset (a crash mid-replace, a torn rename) must load as the
    /// complete prefix — never empty, never a panic — and the next sync must
    /// heal the file to canonical bytes WITHOUT losing the prefix. A `load`
    /// that returns less than the prefix is silent data loss; this gate
    /// refuses it at every offset.
    #[test]
    fn a_torn_store_file_never_loses_the_complete_prefix() {
        let ev = events(0, "a");
        let bytes = serialize_log(&ev).into_bytes();
        for k in 0..=bytes.len() {
            let root = fresh_root("torn");
            fs::create_dir_all(&root).unwrap();
            let store = RelayStore::new(&root);
            fs::write(store.file("p"), &bytes[..k]).unwrap();

            let expected = expected_prefix(&bytes[..k]);
            let loaded = store.load("p");
            assert_eq!(
                loaded, expected,
                "crash at byte {k}: load must return exactly the complete prefix"
            );
            assert_eq!(
                store.read("p"),
                Some(expected.clone()),
                "crash at byte {k}: read must agree with load"
            );

            let healed = store
                .sync("p", &[])
                .unwrap_or_else(|e| panic!("crash at byte {k}: a healing sync must succeed: {e}"));
            assert_eq!(healed, expected, "crash at byte {k}: the healing sync must preserve every prefix event");
            assert_eq!(
                fs::read(store.file("p")).unwrap(),
                serialize_log(&expected).as_bytes(),
                "crash at byte {k}: the healed file must be exactly the canonical prefix"
            );
        }
    }

    /// After a replace the live file is byte-canonical and no tmp survives —
    /// the tmp is the only torn thing a crash can leave, and it is never read.
    #[test]
    fn replace_leaves_a_canonical_file_and_no_tmp() {
        let root = fresh_root("canonical");
        let store = RelayStore::new(&root);
        let ev = events(0, "a");
        store.replace("p", &ev).unwrap();
        assert_eq!(
            fs::read(store.file("p")).unwrap(),
            serialize_log(&ev).as_bytes(),
            "the stored file must be exactly the canonical log"
        );
        assert!(
            !root.join("p.log.tmp").exists(),
            "a completed replace must not leave its tmp behind"
        );
        assert_eq!(store.load("p"), ev, "the stored log reads back exactly");
    }
}
