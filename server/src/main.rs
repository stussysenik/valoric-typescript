//! valoricd — the socket shell around `valoric_relay::handle`, on axum
//! (T20: the user ruled the HTTP surface). All routing, dispatch, and refusal
//! logic lives in `handle`, which takes the store root as an argument and
//! touches no socket; this file only binds (bind_law first), serves, and
//! exits non-zero with a named refusal on any illegal bind.
//!
//! Run: `cargo run -p valoric-relay -- --listen 127.0.0.1:4640 --store ./relay-store`

use std::net::SocketAddr;
use std::path::PathBuf;
use std::process::ExitCode;

use tokio::net::TcpListener;

use valoric_relay::{app, bind_law, store::RelayStore};

const LOOPBACK: &str = "127.0.0.1";
const PORT: u16 = 4640;

fn parse_args() -> Result<(String, u16, PathBuf), String> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let mut host = LOOPBACK.to_string();
    let mut port = PORT;
    let mut store_dir = String::from("./relay-store");
    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--listen" if i + 1 < args.len() => {
                let addr = &args[i + 1];
                let colon = addr.rfind(':').unwrap_or(addr.len());
                host = addr[..colon].to_string();
                if colon < addr.len() {
                    port = addr[colon + 1..].parse().map_err(|_| "listen port must be an integer")?;
                }
                i += 2;
            }
            "--store" if i + 1 < args.len() => {
                store_dir = args[i + 1].clone();
                i += 2;
            }
            _ => return Err("usage: valoricd --listen <host>:<port> --store <dir>".to_string()),
        }
    }
    Ok((host, port, PathBuf::from(store_dir)))
}

#[tokio::main]
async fn main() -> ExitCode {
    let (host, port, store_dir) = match parse_args() {
        Ok(a) => a,
        Err(e) => {
            eprintln!("{e}");
            return ExitCode::FAILURE;
        }
    };
    // The bind law is a refusal before any socket opens (relay spec §5).
    if let Err(refusal) = bind_law(&host) {
        eprintln!("{refusal}");
        return ExitCode::FAILURE;
    }
    let addr: SocketAddr = match format!("{host}:{port}").parse() {
        Ok(a) => a,
        Err(e) => {
            eprintln!("listen {host}:{port}: {e}");
            return ExitCode::FAILURE;
        }
    };
    let listener = match TcpListener::bind(addr).await {
        Ok(l) => l,
        Err(e) => {
            eprintln!("listen {host}:{port}: {e}");
            return ExitCode::FAILURE;
        }
    };
    let store = RelayStore::new(&store_dir);
    println!("valoricd --listen {host}:{port} --store {}", store_dir.display());
    println!("listening on http://{host}:{port}");
    match axum::serve(listener, app(store)).await {
        Ok(()) => ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("serve: {e}");
            ExitCode::FAILURE
        }
    }
}
