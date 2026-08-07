//! openspec/changes/durable/specs/durability/spec.md — the log on disk.
//! Native leg only: wasm32 has no filesystem, so the whole file is excluded
//! there, and the browser persistence seam stays in the surface (Tauri fs
//! commands), never in the core.

#![cfg(not(target_arch = "wasm32"))]

use std::fs;
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::{AtomicU32, Ordering};

use valoric_core::{Event, Kind, LogFile, Payload, Writer, fold, serialize_log};

/// One unique temp path per call — the tests run in parallel.
fn temp_path(tag: &str) -> PathBuf {
    static NEXT: AtomicU32 = AtomicU32::new(0);
    let n = NEXT.fetch_add(1, Ordering::Relaxed);
    let path = std::env::temp_dir().join(format!(
        "valoric-durable-{}-{tag}-{n}.log",
        std::process::id()
    ));
    let _ = fs::remove_file(&path);
    path
}

fn event(seq: u64, path: &str, x: i64) -> Event {
    Event {
        seq,
        t: 1_000,
        w: Writer::Human,
        kind: Kind::Set,
        payload: Payload::at(path).with("x", x),
    }
}

fn append_event(log: &mut LogFile, path: &str, x: i64) -> u64 {
    log.append(1_000, Writer::Human, Kind::Set, Payload::at(path).with("x", x))
        .unwrap()
}

#[test]
fn the_file_is_exactly_the_canonical_log() {
    let path = temp_path("bytes");
    {
        let mut log = LogFile::open(&path).unwrap();
        append_event(&mut log, "box/1", 1);
        append_event(&mut log, "box/2", 2);
        append_event(&mut log, "box/3", 3);
    }
    let on_disk = fs::read(&path).unwrap();
    let canonical = serialize_log(&[event(0, "box/1", 1), event(1, "box/2", 2), event(2, "box/3", 3)]);
    assert_eq!(on_disk, canonical.as_bytes(), "the file must be the canonical log, nothing more");
}

#[test]
fn density_continues_after_reopen() {
    let path = temp_path("density");
    {
        let mut log = LogFile::open(&path).unwrap();
        for i in 0u64..10 {
            append_event(&mut log, &format!("box/{i}"), i as i64);
        }
    }
    let mut log = LogFile::open(&path).unwrap();
    assert_eq!(log.len(), 10);
    for i in 10u64..30 {
        assert_eq!(append_event(&mut log, &format!("box/{i}"), i as i64), i, "reopen must continue the same density");
    }
    assert_eq!(log.len(), 30);
    let seqs: Vec<u64> = log.events().iter().map(|e| e.seq).collect();
    assert_eq!(seqs, (0..30).collect::<Vec<u64>>(), "seq is dense 0..30 in file order");
}

#[test]
fn a_stale_handle_absorbs_lines_before_appending() {
    let path = temp_path("absorb");
    let mut a = LogFile::open(&path).unwrap();
    let mut b = LogFile::open(&path).unwrap();
    append_event(&mut a, "box/1", 1);
    append_event(&mut a, "box/2", 2);
    assert_eq!(append_event(&mut b, "box/3", 3), 2, "b must absorb a's lines before its own append");
    assert_eq!(append_event(&mut a, "box/4", 4), 3, "a must absorb b's line before its own append");
    drop(b);
    let final_log = LogFile::open(&path).unwrap();
    assert_eq!(final_log.len(), 4);
    assert_eq!(final_log.skipped(), 0);
}

#[test]
fn torn_tail_is_skipped_named_and_cut() {
    let path = temp_path("torn");
    {
        let mut log = LogFile::open(&path).unwrap();
        append_event(&mut log, "box/1", 1);
        append_event(&mut log, "box/2", 2);
    }
    let garbage = r#"{"seq":2,"t":1002,"w":"human","kind":"set","payload":{"path":"box/3","fields":{"x":3}}"#;
    let mut file = fs::OpenOptions::new().append(true).open(&path).unwrap();
    file.write_all(garbage.as_bytes()).unwrap();
    drop(file);

    let log = LogFile::open(&path).unwrap();
    assert_eq!(log.len(), 2, "the torn tail must not parse");
    assert_eq!(log.skipped(), garbage.len() as u64, "the load must name the torn tail's bytes");
    assert_eq!(
        fs::metadata(&path).unwrap().len(),
        serialize_log(&[event(0, "box/1", 1), event(1, "box/2", 2)]).len() as u64,
        "the torn tail must be cut, so the next append lands on a clean boundary"
    );

    let mut log = LogFile::open(&path).unwrap();
    assert_eq!(append_event(&mut log, "box/3", 3), 2, "append continues after the repair");
    let final_log = LogFile::open(&path).unwrap();
    assert_eq!(final_log.len(), 3);
    assert_eq!(final_log.skipped(), 0);
}

#[test]
fn mid_file_corruption_refuses_open() {
    let path = temp_path("corrupt");
    {
        let mut log = LogFile::open(&path).unwrap();
        append_event(&mut log, "box/1", 1);
        append_event(&mut log, "box/2", 2);
    }
    let bytes = fs::read(&path).unwrap();
    let first_line = bytes.iter().position(|b| *b == b'\n').unwrap() + 1;
    let mut tampered = Vec::new();
    tampered.extend_from_slice(b"{\"not\":\"an event\"}\n");
    tampered.extend_from_slice(&bytes[first_line..]);
    fs::write(&path, tampered).unwrap();

    assert!(
        LogFile::open(&path).is_err(),
        "a hand-edited log is refused, never silently repaired"
    );
}

#[test]
fn four_threads_append_a_dense_log() {
    let path = temp_path("dense");
    let threads: Vec<_> = (0..4)
        .map(|t| {
            let path = path.clone();
            std::thread::spawn(move || {
                let mut log = LogFile::open(&path).unwrap();
                for i in 0..250 {
                    log.append(
                        1_000,
                        Writer::Human,
                        Kind::Set,
                        Payload::at(&format!("t{t}/b{i}")).with("x", i),
                    )
                    .unwrap();
                }
            })
        })
        .collect();
    for thread in threads {
        thread.join().unwrap();
    }

    let log = LogFile::open(&path).unwrap();
    assert_eq!(log.len(), 1000, "4 × 250 appends must all land");
    let seqs: Vec<u64> = log.events().iter().map(|e| e.seq).collect();
    assert_eq!(seqs, (0..1000).collect::<Vec<u64>>(), "concurrent appenders yield a dense log");

    let mut union = log.events().to_vec();
    union.sort_by_key(|e| e.payload.path.clone());
    assert_eq!(
        fold(log.events()).canonical(),
        fold(&union).canonical(),
        "the concurrent log folds to the same state as the sequential union"
    );
}

/// Power-loss property: a crash at ANY byte offset leaves a file that reopens
/// to exactly the complete-record prefix, names the torn tail, folds to the
/// same state as that prefix, and continues dense on a byte-clean boundary.
/// The one thing no gate can prove is what the OS page cache delivers before
/// power actually dies — that boundary is named, not claimed.
#[test]
fn crash_at_every_byte_keeps_the_complete_prefix() {
    let model = temp_path("crash-model");
    {
        let mut log = LogFile::open(&model).unwrap();
        for i in 0u64..8 {
            append_event(&mut log, &format!("box/{i}"), i as i64);
        }
    }
    let bytes = fs::read(&model).unwrap();
    let canonical = serialize_log(&(0..8).map(|i| event(i, &format!("box/{i}"), i as i64)).collect::<Vec<_>>());
    assert_eq!(bytes, canonical.as_bytes(), "the model must be exactly the canonical log");

    for k in 0..=bytes.len() {
        let path = temp_path("crash-point");
        fs::write(&path, &bytes[..k]).unwrap();

        let last_nl = bytes[..k].iter().rposition(|b| *b == b'\n');
        let complete = match last_nl {
            Some(nl) => bytes[..nl + 1].iter().filter(|b| **b == b'\n').count(),
            None => 0,
        };
        let tail = match last_nl {
            Some(nl) => k as u64 - (nl + 1) as u64,
            None => k as u64,
        };

        let log = LogFile::open(&path).unwrap();
        let expected: Vec<Event> = (0..complete).map(|i| event(i as u64, &format!("box/{i}"), i as i64)).collect();
        assert_eq!(log.events(), expected.as_slice(), "crash at byte {k} must load exactly the complete prefix");
        assert_eq!(log.skipped(), tail, "crash at byte {k} must name its torn tail");
        assert_eq!(
            fold(log.events()).canonical(),
            fold(&expected).canonical(),
            "crash at byte {k} must fold to the complete-prefix state"
        );

        let mut log = LogFile::open(&path).unwrap();
        assert_eq!(
            append_event(&mut log, "box/last", 9),
            complete as u64,
            "crash at byte {k} must continue dense"
        );
        let mut expected_after = expected.clone();
        expected_after.push(event(complete as u64, "box/last", 9));
        let on_disk = fs::read(&path).unwrap();
        assert_eq!(
            on_disk,
            serialize_log(&expected_after).as_bytes(),
            "crash at byte {k} must leave a byte-clean canonical file"
        );
    }
}

/// The one durable branch with no coverage: a LIVE handle whose file gained a
/// torn tail (a sibling process killed mid-append) recovers it in `absorb`,
/// cuts it, and continues dense — no reopen required.
#[test]
fn a_live_handle_recovers_a_crashed_writers_torn_tail() {
    let path = temp_path("live-torn");
    let mut a = LogFile::open(&path).unwrap();
    append_event(&mut a, "box/1", 1);
    append_event(&mut a, "box/2", 2);

    let garbage = r#"{"seq":2,"t":1002,"w":"human","kind":"set","payload":{"path":"box/3","fields":{"x":3}}"#;
    let mut file = fs::OpenOptions::new().append(true).open(&path).unwrap();
    file.write_all(garbage.as_bytes()).unwrap();
    drop(file);

    assert_eq!(
        append_event(&mut a, "box/3", 3),
        2,
        "the live handle must absorb the torn tail, cut it, and continue dense"
    );
    let final_log = LogFile::open(&path).unwrap();
    assert_eq!(final_log.len(), 3);
    assert_eq!(final_log.skipped(), 0);
    let on_disk = fs::read(&path).unwrap();
    assert_eq!(
        on_disk,
        serialize_log(&[event(0, "box/1", 1), event(1, "box/2", 2), event(2, "box/3", 3)]).as_bytes(),
        "the repaired file must be exactly the canonical log"
    );
}

#[test]
fn a_two_thread_race_on_one_path_loses_nothing() {
    let path = temp_path("race");
    let mut handles = Vec::new();
    for t in 0..2 {
        let path = path.clone();
        handles.push(std::thread::spawn(move || {
            let mut log = LogFile::open(&path).unwrap();
            for i in 0..100 {
                log.append(1_000, Writer::Human, Kind::Set, Payload::at("box/x").with("n", i + 1000 * t))
                    .unwrap();
            }
        }));
    }
    for handle in handles {
        handle.join().unwrap();
    }

    let log = LogFile::open(&path).unwrap();
    assert_eq!(log.len(), 200, "two racing appenders must lose nothing");
    let seqs: Vec<u64> = log.events().iter().map(|e| e.seq).collect();
    assert_eq!(seqs, (0..200).collect::<Vec<u64>>());
    let mut union = log.events().to_vec();
    union.sort_by_key(|e| (e.payload.path.clone(), e.seq));
    assert_eq!(fold(log.events()).canonical(), fold(&union).canonical());
}

// ---------------------------------------------------------------------------
// Lane 14 continuation — real-process gates. The first generation proved the
// laws with threads and with a second handle in the same process; these tests
// re-prove them across real `exec` boundaries, where flock, the page cache,
// and the torn-tail machinery are the OS's, not the test's.
//
// Child protocol: the test binary re-execs itself with `--exact durable_child`
// plus a role in `VALORIC_CHILD_ROLE`. In parent mode the child test is a
// no-op; in child mode it never returns to the harness. Killed children are
// SIGKILLed — no destructors, no last-second flush.
// ---------------------------------------------------------------------------

use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

/// Kills the child on drop — a parent panic must never orphan a looping child.
struct KillGuard(Child);

impl Drop for KillGuard {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}

fn spawn_child(role: &str, log_path: &std::path::Path, marker: &std::path::Path, extra: &[(&str, &str)]) -> KillGuard {
    let mut cmd = Command::new(std::env::current_exe().expect("the test binary itself"));
    cmd.arg("--exact").arg("durable_child").arg("--nocapture")
        .env("VALORIC_CHILD_ROLE", role)
        .env("VALORIC_CHILD_LOG", log_path)
        .env("VALORIC_CHILD_MARKER", marker)
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    for (key, value) in extra {
        cmd.env(key, value);
    }
    KillGuard(cmd.spawn().expect("spawn the child test binary"))
}

fn wait_for_marker(marker: &std::path::Path) {
    let deadline = Instant::now() + Duration::from_secs(30);
    while !marker.exists() {
        if Instant::now() >= deadline {
            panic!("child never reached its marker: {}", marker.display());
        }
        std::thread::sleep(Duration::from_millis(10));
    }
}

/// The child side of every real-process gate. Parent mode: no-op. Child mode:
/// `append-die` appends then loops until SIGKILL; `torn-die` appends, writes a
/// torn record, flushes, then loops until SIGKILL; `proc-append` appends a
/// tagged batch and exits 0.
#[test]
fn durable_child() {
    let Ok(role) = std::env::var("VALORIC_CHILD_ROLE") else {
        return;
    };
    let log_path = std::path::PathBuf::from(std::env::var("VALORIC_CHILD_LOG").unwrap());
    let marker = PathBuf::from(std::env::var("VALORIC_CHILD_MARKER").unwrap());
    let mut log = LogFile::open(&log_path).unwrap();
    match role.as_str() {
        "append-die" => {
            for i in 0..5 {
                log.append(1_000, Writer::Human, Kind::Set, Payload::at(&format!("c/b{i}")).with("x", i))
                    .unwrap();
            }
            fs::write(&marker, b"done").unwrap();
            loop {
                std::thread::sleep(Duration::from_secs(1));
            }
        }
        "torn-die" => {
            for i in 0..3 {
                log.append(1_000, Writer::Human, Kind::Set, Payload::at(&format!("c/b{i}")).with("x", i))
                    .unwrap();
            }
            let torn = r#"{"seq":3,"t":1003,"w":"human","kind":"set","payload":{"path":"c/b3","fields":{"x":3}}"#;
            let mut file = fs::OpenOptions::new().append(true).open(&log_path).unwrap();
            file.write_all(torn.as_bytes()).unwrap();
            file.flush().unwrap();
            drop(file);
            fs::write(&marker, b"done").unwrap();
            loop {
                std::thread::sleep(Duration::from_secs(1));
            }
        }
        "proc-append" => {
            let tag = std::env::var("VALORIC_CHILD_TAG").unwrap();
            let count: i64 = std::env::var("VALORIC_CHILD_COUNT").unwrap().parse().unwrap();
            for i in 0..count {
                log.append(1_000, Writer::Human, Kind::Set, Payload::at(&format!("{tag}/b{i}")).with("x", i))
                    .unwrap();
            }
            fs::write(&marker, b"done").unwrap();
        }
        other => panic!("unknown child role: {other}"),
    }
}

/// The strongest durability gate that exists below the platter: a child's
/// `append`s return (and sync), the child is then SIGKILLed — no destructor,
/// no final flush — and every returned record survives reopen, dense, with no
/// torn tail. What no gate can prove is what the hardware does with synced
/// bytes when power actually dies; that boundary is named, not claimed.
#[test]
fn a_killed_childs_returned_appends_survive_reopen() {
    let path = temp_path("kill-durable");
    let marker = path.with_extension("marker");
    let _ = fs::remove_file(&marker);
    let mut child = spawn_child("append-die", &path, &marker, &[]);
    wait_for_marker(&marker);
    child.0.kill().expect("SIGKILL the child");
    child.0.wait().expect("reap the child");

    let log = LogFile::open(&path).unwrap();
    let expected: Vec<Event> = (0..5).map(|i| event(i, &format!("c/b{i}"), i as i64)).collect();
    assert_eq!(log.events(), expected.as_slice(), "every append that returned before the kill must survive");
    assert_eq!(log.skipped(), 0, "a killed-after-sync writer leaves no torn tail");
    let on_disk = fs::read(&path).unwrap();
    assert_eq!(on_disk, serialize_log(&expected).as_bytes(), "the file is exactly the canonical log");
    assert_eq!(fold(log.events()).canonical(), fold(&expected).canonical());
}

/// A LIVE handle recovers the torn tail of a SIGKILLed sibling process — the
/// same recovery, but the crash is a real kill mid-write and the recovery is
/// a real absorb across an exec boundary, not a simulated write.
#[test]
fn a_live_handle_recovers_a_killed_writers_torn_tail() {
    let path = temp_path("kill-torn");
    let marker = path.with_extension("marker");
    let _ = fs::remove_file(&marker);
    let mut live = LogFile::open(&path).unwrap();

    let mut child = spawn_child("torn-die", &path, &marker, &[]);
    wait_for_marker(&marker);
    child.0.kill().expect("SIGKILL the child");
    child.0.wait().expect("reap the child");

    assert_eq!(
        append_event(&mut live, "box/3", 3),
        3,
        "the live handle must absorb the killed writer's torn tail and continue dense"
    );
    let final_log = LogFile::open(&path).unwrap();
    assert_eq!(final_log.len(), 4);
    assert_eq!(final_log.skipped(), 0, "the repair must be byte-clean");
    let expected: Vec<Event> = (0..3)
        .map(|i| event(i, &format!("c/b{i}"), i as i64))
        .chain(std::iter::once(event(3, "box/3", 3)))
        .collect();
    let on_disk = fs::read(&path).unwrap();
    assert_eq!(on_disk, serialize_log(&expected).as_bytes(), "the repaired file is exactly the canonical log");
}

/// Four real processes, each with its own handle and its own flock, append
/// concurrently: the log stays dense `0..999`, nothing is lost, no line is
/// torn, and the fold of the file equals the fold of the sequential union —
/// the multi-process claim the first generation printed NOT PROVEN.
#[test]
fn four_processes_append_a_dense_log() {
    let path = temp_path("proc-dense");
    let children: Vec<KillGuard> = (0..4)
        .map(|p| {
            let marker = path.with_extension(format!("m{p}"));
            let _ = fs::remove_file(&marker);
            spawn_child(
                "proc-append",
                &path,
                &marker,
                &[("VALORIC_CHILD_TAG", &format!("p{p}")), ("VALORIC_CHILD_COUNT", "250")],
            )
        })
        .collect();
    for mut child in children {
        assert!(
            child.0.wait().expect("reap the child").success(),
            "every appender process must exit 0"
        );
    }

    let log = LogFile::open(&path).unwrap();
    assert_eq!(log.len(), 1000, "4 × 250 process appends must all land");
    let seqs: Vec<u64> = log.events().iter().map(|e| e.seq).collect();
    assert_eq!(seqs, (0..1000).collect::<Vec<u64>>(), "real processes yield a dense log");

    let mut union = log.events().to_vec();
    union.sort_by_key(|e| e.payload.path.clone());
    assert_eq!(
        fold(log.events()).canonical(),
        fold(&union).canonical(),
        "the multi-process log folds to the same state as the sequential union"
    );
    assert_eq!(log.skipped(), 0);
}
