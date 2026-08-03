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
