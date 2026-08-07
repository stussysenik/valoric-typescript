//! The live round trip (relay tasks.md 2.2): the real binary's socket path,
//! on an ephemeral loopback port, with a raw `TcpStream` client. No external
//! network — the client and the server are the same process's children of the
//! same socket, spawned in-test. This is the byte-level twin of the
//! handle-level tests: the socket shell must not alter a byte of the law.

use std::io::{Read, Write};
use std::net::TcpListener;
use std::process::{Command, Stdio};
use std::thread;
use std::time::{Duration, Instant};

use valoric_core::{fold, merge, parse_log, serialize_log, Kind, Payload, Writer};
use valoric_relay::bind_law;

fn gesture_a() -> String {
    let mut log = valoric_core::Store::new();
    log.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    log.append(1010, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10).with("y", 20));
    log.append(1020, Writer::Human, Kind::Set, Payload::at("box/1").with("w", 160).with("h", 90));
    log.append(1030, Writer::Human, Kind::MarkClose, Payload::at("box/1"));
    log.snapshot()
}

fn gesture_b() -> String {
    let mut log = valoric_core::Store::new();
    log.append(2000, Writer::Golem, Kind::Set, Payload::at("box/2").with("x", 32).with("y", 48));
    log.append(2010, Writer::Golem, Kind::MarkClose, Payload::at("box/2"));
    log.snapshot()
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

fn http_get(port: u16, project: &str) -> (u16, String) {
    exchange(
        port,
        &format!("GET /v0/sync/{project} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n"),
    )
}

#[test]
fn bind_law_rejects_public_hosts_at_the_cli() {
    let out = Command::new(env!("CARGO_BIN_EXE_valoricd"))
        .args(["--listen", "0.0.0.0:0"])
        .output()
        .unwrap();
    assert!(!out.status.success(), "a public bind must exit non-zero");
    let stderr = String::from_utf8_lossy(&out.stderr);
    assert!(stderr.contains("loopback only"), "refusal must name the bind law: {stderr}");
}

/// Spawn the binary on a fresh ephemeral port, run the two-device round trip
/// over real HTTP, kill it, and verify the store file on disk is the same
/// ledger a handle-level test reads.
#[test]
fn two_machines_converge_over_real_http() {
    // A free port: bind, note it, drop the listener so the child can bind.
    let probe = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = probe.local_addr().unwrap().port();
    drop(probe);

    let store_dir = std::env::temp_dir().join(format!("valoric-relay-live-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&store_dir);
    let mut child = Command::new(env!("CARGO_BIN_EXE_valoricd"))
        .args(["--listen", &format!("127.0.0.1:{port}"), "--store", store_dir.to_str().unwrap()])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();

    // Wait for the port to accept.
    let deadline = Instant::now() + Duration::from_secs(10);
    loop {
        if std::net::TcpStream::connect(("127.0.0.1", port)).is_ok() {
            break;
        }
        assert!(Instant::now() < deadline, "valoricd did not come up");
        thread::sleep(Duration::from_millis(50));
    }

    let a = gesture_a();
    let b = gesture_b();
    let expected = serialize_log(&merge(&parse_log(&a), &parse_log(&b)));

    // Device A syncs, device B syncs, then both re-sync — in either order.
    let (sa, ra) = http_post(port, "live", &a);
    assert_eq!(sa, 200);
    let (sb, rb) = http_post(port, "live", &b);
    assert_eq!(sb, 200);
    assert_eq!(rb, expected, "B's first sync must already return the merged log");
    assert_eq!(ra, a, "A's first sync returns its own log when the store is empty");
    let (_, ra2) = http_post(port, "live", &a);
    let (_, rb2) = http_post(port, "live", &b);
    assert_eq!(ra2, expected);
    assert_eq!(rb2, expected);

    // The store file is the same ledger a reader would parse.
    let file = std::fs::read(store_dir.join("live.log")).unwrap();
    assert_eq!(String::from_utf8(file).unwrap(), expected);

    // A malformed body is refused with a named reason over the wire too.
    let (status, body) = http_post(port, "live", "not canonical");
    assert_eq!(status, 400);
    assert!(body.starts_with("relay_malformed"));
    let file = std::fs::read(store_dir.join("live.log")).unwrap();
    assert_eq!(String::from_utf8(file).unwrap(), expected, "a refused body must not touch the store");

    let _ = child.kill();
    let _ = child.wait();
    let _ = bind_law("127.0.0.1"); // keep the import alive for the needle gate
    let _ = std::fs::remove_dir_all(&store_dir);
}

/// The relay-clone live leg (relay-clone tasks.md 3.1): device B gets the
/// project from the relay — no out-of-band project id. A syncs a real
/// document, B clones over real HTTP (empty log or GET), B reopens to the
/// same folded state, B edits and syncs, A syncs, both converge to the
/// locally-computed merge bytes.
#[test]
fn device_b_clones_then_edits_and_converges_over_real_http() {
    let probe = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let port = probe.local_addr().unwrap().port();
    drop(probe);

    let store_dir = std::env::temp_dir().join(format!("valoric-relay-clone-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&store_dir);
    let mut child = Command::new(env!("CARGO_BIN_EXE_valoricd"))
        .args(["--listen", &format!("127.0.0.1:{port}"), "--store", store_dir.to_str().unwrap()])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .unwrap();

    let deadline = Instant::now() + Duration::from_secs(10);
    loop {
        if std::net::TcpStream::connect(("127.0.0.1", port)).is_ok() {
            break;
        }
        assert!(Instant::now() < deadline, "valoricd did not come up");
        thread::sleep(Duration::from_millis(50));
    }

    // Device A syncs a real document; the relay now holds its canonical log.
    let a = gesture_a();
    let (sa, _) = http_post(port, "clone", &a);
    assert_eq!(sa, 200);

    // Device B (empty local log) clones over real HTTP: the GET answers the
    // stored log, byte for byte, and an empty push answers the same bytes.
    let (sg, clone) = http_get(port, "clone");
    assert_eq!(sg, 200);
    assert_eq!(clone, a, "the clone is the relay's stored canonical log");
    let (sp, pull) = http_post(port, "clone", "");
    assert_eq!(sp, 200);
    assert_eq!(pull, a, "an empty push is a full pull — same bytes as the GET");

    // B reopens to the same folded state as device A.
    let b_state = fold(&parse_log(&clone));
    let a_state = fold(&parse_log(&a));
    assert_eq!(b_state.field("box/1", "x"), a_state.field("box/1", "x"));
    assert_eq!(b_state.field("box/1", "w"), Some(160));

    // B edits (replay A's events, then one more), syncs; A syncs; both converge.
    let mut b_log = valoric_core::Store::new();
    b_log.append(1000, Writer::Human, Kind::MarkOpen, Payload::at("box/1"));
    b_log.append(1010, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 10).with("y", 20));
    b_log.append(1020, Writer::Human, Kind::Set, Payload::at("box/1").with("w", 160).with("h", 90));
    b_log.append(1030, Writer::Human, Kind::MarkClose, Payload::at("box/1"));
    b_log.append(3000, Writer::Human, Kind::Set, Payload::at("box/1").with("x", 42));
    let b_local = b_log.snapshot();
    let expected = serialize_log(&merge(&parse_log(&a), &parse_log(&b_local)));

    let (sb, rb) = http_post(port, "clone", &b_local);
    assert_eq!(sb, 200);
    assert_eq!(rb, expected, "B's sync after the clone returns the merged log");
    let (sa2, ra2) = http_post(port, "clone", &a);
    assert_eq!(sa2, 200);
    assert_eq!(ra2, expected, "A converges to the same bytes");
    let file = std::fs::read(store_dir.join("clone.log")).unwrap();
    assert_eq!(String::from_utf8(file).unwrap(), expected);

    // An unknown project refuses by name over the wire, byte-neutral on the store.
    let (su, body) = http_get(port, "p-ghost");
    assert_eq!(su, 404);
    assert!(body.starts_with("clone_unknown_project"));
    assert!(!store_dir.join("p-ghost.log").exists());

    let _ = child.kill();
    let _ = child.wait();
    let _ = bind_law("127.0.0.1");
    let _ = std::fs::remove_dir_all(&store_dir);
}
