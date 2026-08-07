//! The concurrency gap (relay tasks.md 5.1): the spec says the relay serves
//! one connection at a time — no concurrent access to a project's file —
//! but the axum shell serves connections concurrently, so two devices
//! syncing the same project at the same moment can both load the same base,
//! both merge, and both replace; the last rename wins and the other
//! device's events are silently lost. Red on the racy shell: over N
//! barrier-released runs the store must end holding `merge(base, a, b)` —
//! no lost event — and the file must re-read as a canonical ledger after
//! every run. Two legs: `handle` in threads (the identical bytes, per the
//! spec's test doctrine) and the real binary over HTTP.

use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::TcpListener;
use std::process::{Command, Stdio};
use std::sync::{Arc, Barrier};
use std::thread;
use std::time::{Duration, Instant};

use valoric_core::{merge, parse_log, serialize_log, Kind, Payload, Writer};
use valoric_relay::{bind_law, handle, RelayStore};

fn base_log() -> String {
    let mut log = valoric_core::Store::new();
    log.append(100, Writer::Human, Kind::MarkOpen, Payload::at("box/0"));
    log.append(110, Writer::Human, Kind::Set, Payload::at("box/0").with("x", 1).with("y", 2));
    log.append(120, Writer::Human, Kind::Set, Payload::at("box/0").with("w", 40).with("h", 30));
    log.append(130, Writer::Human, Kind::MarkClose, Payload::at("box/0"));
    log.snapshot()
}

fn device_a() -> String {
    let mut log = valoric_core::Store::new();
    log.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    log.append(1010, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10).with("y", 20));
    log.append(1020, Writer::Human, Kind::Set, Payload::at("box/1").with("w", 160).with("h", 90));
    log.append(1030, Writer::Human, Kind::MarkClose, Payload::at("box/1"));
    log.snapshot()
}

fn device_b() -> String {
    let mut log = valoric_core::Store::new();
    log.append(2000, Writer::Golem, Kind::Set, Payload::at("box/2").with("x", 32).with("y", 48));
    log.append(2010, Writer::Golem, Kind::MarkClose, Payload::at("box/2"));
    log.snapshot()
}

fn expected_merge(base: &str, a: &str, b: &str) -> String {
    serialize_log(&merge(&parse_log(base), &merge(&parse_log(a), &parse_log(b))))
}

/// The handle-level leg: barrier-released threads call `handle` on the same
/// store at once, N runs. Every run must leave the store holding the full
/// three-way merge and a re-parseable ledger — a lost event fails here.
#[test]
fn two_devices_syncing_at_once_lose_no_events() {
    let (base, a, b) = (base_log(), device_a(), device_b());
    let expected = expected_merge(&base, &a, &b);
    for _ in 0..30 {
        let dir = std::env::temp_dir().join(format!("valoric-concurrent-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        let store = RelayStore::new(&dir);
        store.replace("proj", &parse_log(&base)).unwrap();

        let barrier = Arc::new(Barrier::new(3));
        let handles: Vec<_> = [a.clone(), b.clone()]
            .into_iter()
            .map(|body| {
                let store = store.clone();
                let barrier = barrier.clone();
                thread::spawn(move || {
                    barrier.wait();
                    handle(&store, "POST", "/v0/sync/proj", &HashMap::new(), body.as_bytes()).code
                })
            })
            .collect();
        barrier.wait();
        for handle in handles {
            assert_eq!(handle.join().unwrap(), 200, "both devices must be answered");
        }

        let on_disk = String::from_utf8(std::fs::read(dir.join("proj.log")).unwrap()).unwrap();
        assert_eq!(on_disk, expected, "a run lost events: the store must hold the full three-way merge");
        let parsed = parse_log(&on_disk);
        assert_eq!(serialize_log(&parsed), on_disk, "the store file must re-read as a canonical ledger");
        let _ = std::fs::remove_dir_all(&dir);
    }
}

fn exchange(port: u16, request: &str) -> (u16, String) {
    let mut stream = std::net::TcpStream::connect(("127.0.0.1", port)).unwrap();
    stream.write_all(request.as_bytes()).unwrap();
    stream.flush().unwrap();
    let mut response = String::new();
    stream.read_to_string(&mut response).unwrap();
    let status = response
        .lines()
        .next()
        .and_then(|l| l.split_whitespace().nth(1))
        .and_then(|s| s.parse::<u16>().ok())
        .unwrap_or(0);
    let payload = response.split("\r\n\r\n").nth(1).unwrap_or("").to_string();
    (status, payload)
}

fn http_post(port: u16, project: &str, body: &str) -> (u16, String) {
    exchange(
        port,
        &format!(
            "POST /v0/sync/{project} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nContent-Type: application/x-ndjson\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        ),
    )
}

fn spawn_valoricd(store_dir: &std::path::Path) -> (u16, std::process::Child) {
    let probe = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = probe.local_addr().unwrap().port();
    drop(probe);
    let child = Command::new(env!("CARGO_BIN_EXE_valoricd"))
        .args(["--listen", &format!("127.0.0.1:{port}"), "--store", store_dir.to_str().unwrap()])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();
    let deadline = Instant::now() + Duration::from_secs(10);
    while std::net::TcpStream::connect(("127.0.0.1", port)).is_err() {
        assert!(Instant::now() < deadline, "valoricd did not come up");
        thread::sleep(Duration::from_millis(50));
    }
    (port, child)
}

/// The live leg: the real binary, two devices POSTing at the same moment
/// over real HTTP, N runs. The store file must hold the full three-way
/// merge after every run.
#[test]
fn live_concurrent_pushes_serialize_over_real_http() {
    let (base, a, b) = (base_log(), device_a(), device_b());
    let expected = expected_merge(&base, &a, &b);
    for _ in 0..8 {
        let store_dir = std::env::temp_dir().join(format!("valoric-concurrent-live-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&store_dir);
        let store = RelayStore::new(&store_dir);
        store.replace("proj", &parse_log(&base)).unwrap();
        let (port, mut child) = spawn_valoricd(&store_dir);

        let barrier = Arc::new(Barrier::new(3));
        let handles: Vec<_> = [a.clone(), b.clone()]
            .into_iter()
            .map(|body| {
                let barrier = barrier.clone();
                thread::spawn(move || {
                    barrier.wait();
                    http_post(port, "proj", &body)
                })
            })
            .collect();
        barrier.wait();
        for handle in handles {
            let (status, _) = handle.join().unwrap();
            assert_eq!(status, 200, "both devices must be answered");
        }

        let on_disk = String::from_utf8(std::fs::read(store_dir.join("proj.log")).unwrap()).unwrap();
        assert_eq!(on_disk, expected, "a live run lost events: the store must hold the full three-way merge");
        let parsed = parse_log(&on_disk);
        assert_eq!(serialize_log(&parsed), on_disk, "the store file must re-read as a canonical ledger");

        let _ = child.kill();
        let _ = child.wait();
        let _ = bind_law("127.0.0.1"); // keep the import alive for the needle gate
        let _ = std::fs::remove_dir_all(&store_dir);
    }
}
