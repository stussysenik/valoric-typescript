//! The relay (openspec/changes/relay tasks.md 1.1) — the round trip without
//! new math.
//!
//! A sync is one merge: the client's log and the cache's log are united by the
//! closed merge law (v1.0.0), so the relay fabricates no event, reorders by the
//! recorded data, and reads no wall clock. The response is the merged canonical
//! log; the client merges again locally, and commutativity makes sync order
//! irrelevant.

use crate::canonical::{parse_log_strict, serialize_log};
use crate::fold::fold;
use crate::grammar::validate_state;
use crate::merge::merge;

/// The pure relay: cache bytes in, client bytes in, merged canonical NDJSON
/// out.
///
/// Both inputs are canonicalized with the existing spellings (`parse_log_strict`
/// skips a torn tail and refuses a corrupt complete line by name,
/// `serialize_log` re-serializes canonically), so a store file or a device
/// log can be handed over without a second format. A malformed input is a
/// named `relay_malformed` refusal — the relay changes no byte of the store.
///
/// The merged fold is grammar-checked before the merged bytes are answered:
/// a merge that would fold to a document the commit path refuses (the commit
/// path refuses deleting a wired box by name; the merge path must not bypass
/// it) is refused by name, zero bytes (FINDING B, lane 24).
pub fn relay_sync(cache: &str, client: &str) -> Result<String, String> {
    let cache_events = parse_log_strict(cache).map_err(|err| format!("relay_malformed: cache {err}"))?;
    let client_events = parse_log_strict(client).map_err(|err| format!("relay_malformed: client {err}"))?;
    let union = merge(&cache_events, &client_events);
    if let Err(refusal) = validate_state(&fold(&union)) {
        return Err(format!("merge_refused: {}: {}", refusal.path, refusal.rule));
    }
    Ok(serialize_log(&union))
}
