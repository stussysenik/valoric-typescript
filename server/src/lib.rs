//! The relay — the round trip that merge deferred (openspec/changes/relay).
//!
//! `handle` is the whole server: routing, dispatch, and every refusal, taking
//! the store root as an argument and touching no socket (mined from the
//! sibling's `sync/Valoricd.hx`). `main.rs` is the axum socket shell (T20:
//! the user ruled the HTTP surface); the tests call `handle` directly and
//! exercise the identical bytes.
//!
//! The relay is a cache, never the source of truth (CLAUDE.md §3): it embeds
//! the core crate and calls the same `merge`, `parse_log`, `serialize_log`
//! the client calls. There is no document logic here — no fold, no grammar,
//! no op construction — only routing, storage, and the merge call.

pub mod store;
pub use store::RelayStore;
use std::collections::HashMap;

use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{header, HeaderMap, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::{any, Router};

use valoric_core::{parse_log_strict, serialize_log};

/// The bind law (mined): loopback only. Public hosting is a blocking user
/// gate; this pure function is the one place the decision could leak into
/// code, so it lives here with a test.
pub fn bind_law(host: &str) -> Result<(), String> {
    match host {
        "127.0.0.1" | "localhost" | "::1" => Ok(()),
        _ => Err(format!("public hosting is user-gated: binding {host} is refused — loopback only")),
    }
}

/// One outcome a peer can receive: status, body, content type, and the
/// loopback origin this response may be read from, if any. Pure data — the
/// socket shell turns it into HTTP bytes.
#[derive(Debug, Clone)]
pub struct Outcome {
    pub code: u16,
    pub body: String,
    pub content_type: Option<&'static str>,
    pub cors_origin: Option<String>,
    /// Extra response headers, in order — the preflight allowances.
    pub extra_headers: Vec<(String, String)>,
}

impl Outcome {
    pub fn new(code: u16, body: impl Into<String>) -> Self {
        Self { code, body: body.into(), content_type: None, cors_origin: None, extra_headers: Vec::new() }
    }

    fn with_origin(code: u16, body: impl Into<String>, origin: Option<String>) -> Self {
        Self { code, body: body.into(), content_type: None, cors_origin: origin, extra_headers: Vec::new() }
    }

    pub fn ndjson(body: String, origin: Option<String>) -> Self {
        Self { code: 200, body, content_type: Some("application/x-ndjson"), cors_origin: origin, extra_headers: Vec::new() }
    }
}

/// The host of a `scheme://host[:port]` Origin header. A malformed origin is
/// not loopback by construction.
pub fn origin_host(origin: &str) -> Option<&str> {
    let rest = origin.split("://").nth(1)?;
    let host_port = rest.split('/').next().filter(|hp| !hp.is_empty())?;
    if let Some(end) = host_port.find(']') {
        Some(&host_port[1..end]) // [::1]:port
    } else {
        Some(host_port.rsplit_once(':').map_or(host_port, |(h, _)| h))
    }
}

fn is_loopback_origin(origin: &str) -> bool {
    origin_host(origin).is_some_and(|h| matches!(h, "127.0.0.1" | "localhost" | "::1"))
}

/// A project id may name only one file: letters, digits, `-`, `_`. Anything
/// else (`.` blocks `..`, `/` and `\` block traversal) is refused by name.
pub fn project_law(project: &str) -> Result<(), Outcome> {
    if project.is_empty() || !project.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_') {
        return Err(Outcome::new(400, format!("relay_bad_project: {project:?} is not a project id")));
    }
    Ok(())
}

/// One sync round trip, touching no socket: refuse by name any body that is
/// not byte-stable under parse→re-serialize, merge with the stored log via
/// the core's merge law, atomically replace the store file, answer with the
/// merged canonical NDJSON log. A push is a pull — the response is the
/// merged log, so a fresh device's empty push clones the project.
fn sync(store: &RelayStore, project: &str, body: &[u8], origin: Option<String>) -> Outcome {
    if let Err(f) = project_law(project) {
        return f;
    }
    let body = match std::str::from_utf8(body) {
        Ok(s) => s,
        Err(_) => return Outcome::with_origin(400, "relay_malformed: body is not UTF-8", origin),
    };
    // The parse law: the body must re-serialize to itself under the strict
    // parse — a torn tail is skipped, a corrupt complete line refuses by
    // name with its position, and a non-canonical spelling yields a
    // mismatch. Every refusal is 400 relay_malformed and byte-neutral.
    let received = match parse_log_strict(body) {
        Ok(events) => events,
        Err(err) => return Outcome::with_origin(400, format!("relay_malformed: {err}"), origin),
    };
    if serialize_log(&received) != body {
        return Outcome::with_origin(400, "relay_malformed: body is not canonical v0.1.0 NDJSON", origin);
    }
    let merged = match store.sync(project, &received) {
        Ok(merged) => merged,
        Err(e) if e.kind() == std::io::ErrorKind::InvalidData => {
            // FINDING B server seam: a merged fold the grammar refuses is a
            // client-data 400 named `merge_refused` (the core seam answers the
            // same name), byte-neutral — never a 500 the client cannot fix.
            return Outcome::with_origin(400, e.to_string(), origin);
        }
        Err(e) => return Outcome::with_origin(500, format!("relay_store: {e}"), origin),
    };
    Outcome::ndjson(serialize_log(&merged), origin)
}

/// One clone, touching no socket (relay-clone: a push is a pull — GET is the
/// same bytes a sync's merged response carries). The relay only ever answers
/// what it holds: a project it does not have is refused by name
/// (`clone_unknown_project`, 404), byte-neutral on both sides — a clone never
/// fabricates a document.
fn clone(store: &RelayStore, project: &str, origin: Option<String>) -> Outcome {
    if let Err(f) = project_law(project) {
        return f;
    }
    match store.read(project) {
        Some(events) => Outcome::ndjson(serialize_log(&events), origin),
        None => Outcome::with_origin(404, format!("clone_unknown_project: relay does not hold {project:?}"), origin),
    }
}

/// The whole server, as a pure function: routing, dispatch, and every refusal
/// a peer can receive, taking the store root as an argument and touching no
/// socket. The axum shell in main.rs dispatches here; tests call this and
/// exercise the identical bytes.
pub fn handle(store: &RelayStore, method: &str, path: &str, headers: &HashMap<String, String>, body: &[u8]) -> Outcome {
    let origin = headers.get("origin").cloned();
    let cors = origin.clone();
    // The gate is the response's own law: an origin that is not loopback — or
    // that cannot be emitted as a header value at all (a control byte after
    // the `[::1]` bracket, a header-injection attempt) — refuses by name with
    // zero bytes, and the response assembly below never parses it. A refusal
    // is a name, a path, and zero bytes; a panic is none of those.
    if let Some(o) = origin.as_deref().filter(|o| {
        !is_loopback_origin(o) || header::HeaderValue::from_str(o).is_err()
    }) {
        return Outcome::with_origin(403, format!("origin {o} is not loopback"), None);
    }
    match (method, path.strip_prefix("/v0/sync/")) {
        // Preflight for the browser's fetch; only loopback origins reach here.
        // A preflight needs the full allowance set (origin + headers +
        // methods) — the browser refuses a content-type header the preflight
        // did not name, found by the two-device browser E2E.
        ("OPTIONS", Some(project)) => match project_law(project) {
            Ok(()) => Outcome {
                code: 200,
                body: String::new(),
                content_type: None,
                cors_origin: cors.clone(),
                extra_headers: vec![
                    ("Access-Control-Allow-Headers".to_string(), "content-type".to_string()),
                    ("Access-Control-Allow-Methods".to_string(), "GET, POST, OPTIONS".to_string()),
                ],
            },
            Err(f) => f,
        },
        ("POST", Some(project)) => sync(store, project, body, cors),
        ("GET", Some(project)) => clone(store, project, cors),
        _ => Outcome::with_origin(404, "relay_not_found: expected GET or POST /v0/sync/<project>", cors),
    }
}

/// The axum app: one route, everything else falls through to `handle`'s 404.
/// The state is the store root; the shell binds it (bind_law) before serving.
pub fn app(store: RelayStore) -> Router {
    Router::new().route("/v0/sync/{project}", any(handler)).with_state(store)
}

async fn handler(
    State(store): State<RelayStore>,
    method: Method,
    Path(project): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let map = headers
        .iter()
        .map(|(name, value)| (name.as_str().to_lowercase(), value.to_str().unwrap_or("").to_string()))
        .collect();
    let outcome = handle(&store, method.as_str(), &format!("/v0/sync/{project}"), &map, &body);
    outcome.into_response()
}

impl IntoResponse for Outcome {
    fn into_response(self) -> Response {
        let mut res = Response::new(self.body.into());
        *res.status_mut() = StatusCode::from_u16(self.code).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
        if let Some(t) = self.content_type {
            res.headers_mut().insert(header::CONTENT_TYPE, t.parse().unwrap());
        }
        if let Some(o) = self.cors_origin {
            res.headers_mut().insert(header::ACCESS_CONTROL_ALLOW_ORIGIN, o.parse().unwrap());
        }
        for (name, value) in self.extra_headers {
            if let (Ok(name), Ok(value)) = (
                header::HeaderName::from_bytes(name.as_bytes()),
                value.parse(),
            ) {
                res.headers_mut().insert(name, value);
            }
        }
        res
    }
}
