//! WebAssembly bindings for the Valoric core.
//! Exposes a JSON string boundary for target-independent type safety.

use std::collections::BTreeMap;
use std::str::FromStr;
use wasm_bindgen::prelude::wasm_bindgen;
use crate::analysis::Analysis;
use crate::event::{Kind, Payload, Writer};
use crate::expr::eval_at as core_eval_at;
use crate::fold::{State, fold};
use crate::op::{Op, coalesce, apply_op, invert};
use crate::history::History;
use crate::log::Log;
use crate::canonical::{self, Json};

#[wasm_bindgen]
pub fn fold_events(log_str: &str) -> Result<String, String> {
    // The fold is a read the user sees: a corrupt complete line refuses by
    // name (parse_log_strict, the durable path's law); only a torn tail is
    // dropped (DOCS/FORMAT.md §1).
    let events = canonical::parse_log_strict(log_str)?;
    let state = fold(&events);
    let json = state.to_json();
    Ok(canonical::serialize(&json))
}

/// Parse and re-serialize a log canonically — the store's I/O
/// (merge spec: `serialize_log` / `parse_log_strict` are the store's I/O). A
/// torn trailing line is dropped per DOCS/FORMAT.md §1; a corrupt complete
/// line is a named refusal, so the load path never truncates damage
/// silently. The output is the bytes a file or a relay would carry.
#[wasm_bindgen]
pub fn canonicalize_log(log_str: &str) -> Result<String, String> {
    let events = canonical::parse_log_strict(log_str).map_err(|detail| {
        // A corrupt COMPLETE line refuses by name with a byte offset (the
        // strict-parse law, DOCS/FORMAT.md §1): the throw is a structured
        // refusal, the same boundary merge_events uses, so the load seam
        // reads rule + byte detail without parsing prose.
        let mut map = BTreeMap::new();
        map.insert("rule".to_owned(), Json::String("corrupt_log_line".to_owned()));
        map.insert("path".to_owned(), Json::String(detail));
        canonical::serialize(&Json::Object(map))
    })?;
    Ok(canonical::serialize_log(&events))
}

/// Merge two logs (canonical NDJSON in, merged canonical NDJSON out) — the
/// offline convergence function, pure and deterministic. A malformed input
/// is a named refusal. The merged fold is grammar-checked before the bytes
/// are returned: a merge that would fold to a document the commit path
/// refuses is refused by name, zero bytes (FINDING B, lane 24).
#[wasm_bindgen]
pub fn merge_events(a: &str, b: &str) -> Result<String, String> {
    let merged = crate::merge::merge(
        &canonical::parse_log_strict(a)?,
        &canonical::parse_log_strict(b)?,
    );
    if let Err(refusal) = crate::grammar::validate_state(&crate::fold::fold(&merged)) {
        let mut map = BTreeMap::new();
        map.insert("rule".to_owned(), Json::String(refusal.rule));
        map.insert("path".to_owned(), Json::String(refusal.path));
        return Err(canonical::serialize(&Json::Object(map)));
    }
    Ok(canonical::serialize_log(&merged))
}

/// The relay (openspec/changes/relay): cache log and client log in, merged
/// canonical NDJSON out. The same merge law, on the wire — the relay
/// fabricates nothing and reads no wall clock. A malformed input is a named
/// refusal (`relay_malformed`), byte-neutral.
#[wasm_bindgen]
pub fn relay_sync(cache: &str, client: &str) -> Result<String, String> {
    crate::relay::relay_sync(cache, client)
}

#[wasm_bindgen]
pub fn coalesce_events(log_str: &str) -> Result<String, String> {
    let events = canonical::parse_log_strict(log_str)?;
    let ops = coalesce(&events);
    let json_array = Json::Array(ops.iter().map(|op| op.to_json_for_hashing()).collect());
    Ok(canonical::serialize(&json_array))
}

/// Evaluate the expression living at a document path — the typed timeline
/// read. Pure and deterministic: the same state, path, and clock produce the
/// same i64 on every leg. The TS preview binds this to prove preview parity
/// with the Rust evaluation (product-horizon: motion timeline editing).
#[wasm_bindgen]
pub fn eval_at(state_json: &str, path: &str, clock: i64) -> Result<i64, String> {
    let state_val = canonical::parse(state_json)?;
    let state = State::from_json(&state_val)?;
    core_eval_at(&state, path, clock).map_err(|e| e.to_string())
}

#[wasm_bindgen]
pub fn invert_op(op_json: &str) -> Result<String, String> {
    let json = canonical::parse(op_json)?;
    let op = Op::from_json(&json)?;
    let inverted = invert(&op);
    let inverted_json = inverted.to_json_for_hashing();
    Ok(canonical::serialize(&inverted_json))
}

#[wasm_bindgen]
pub fn apply_op_to_state(state_json: &str, op_json: &str) -> Result<String, String> {
    let state_val = canonical::parse(state_json)?;
    let state = State::from_json(&state_val)?;
    let op_val = canonical::parse(op_json)?;
    let op = Op::from_json(&op_val)?;
    let next_state = apply_op(&state, &op);
    let next_state_json = next_state.to_json();
    Ok(canonical::serialize(&next_state_json))
}

#[wasm_bindgen]
pub fn hash_op(op_json: &str) -> Result<String, String> {
    let json = canonical::parse(op_json)?;
    let mut op = Op::from_json(&json)?;
    op.id = op.hash();
    let res_json = op.to_json_for_hashing();
    Ok(canonical::serialize(&res_json))
}

#[wasm_bindgen]
pub fn validate_op_against_state(state_json: &str, op_json: &str) -> Result<(), String> {
    let state_val = canonical::parse(state_json)?;
    let state = State::from_json(&state_val)?;
    let op_val = canonical::parse(op_json)?;
    let op = Op::from_json(&op_val)?;
    if let Err(refusal) = crate::grammar::validate_op(&state, &op) {
        let mut map = BTreeMap::new();
        map.insert("rule".to_owned(), Json::String(refusal.rule));
        map.insert("path".to_owned(), Json::String(refusal.path));
        Err(canonical::serialize(&Json::Object(map)))
    } else {
        Ok(())
    }
}

#[wasm_bindgen]
pub fn validate_state(state_json: &str) -> Result<(), String> {
    let state_val = canonical::parse(state_json)?;
    let state = State::from_json(&state_val)?;
    if let Err(refusal) = crate::grammar::validate_state(&state) {
        let mut map = BTreeMap::new();
        map.insert("rule".to_owned(), Json::String(refusal.rule));
        map.insert("path".to_owned(), Json::String(refusal.path));
        Err(canonical::serialize(&Json::Object(map)))
    } else {
        Ok(())
    }
}

#[wasm_bindgen]
pub struct HistoryEngine {
    inner: History,
}

impl Default for HistoryEngine {
    fn default() -> Self {
        Self::new()
    }
}

#[wasm_bindgen]
impl HistoryEngine {
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new() -> Self {
        Self { inner: History::new() }
    }

    pub fn commit(&mut self, name: &str, op_json: &str) -> Result<(), String> {
        let json = canonical::parse(op_json)?;
        let op = Op::from_json(&json)?;
        if let Err(refusal) = crate::grammar::validate_op(&self.inner.state, &op) {
            let mut map = BTreeMap::new();
            map.insert("rule".to_owned(), Json::String(refusal.rule));
            map.insert("path".to_owned(), Json::String(refusal.path));
            return Err(canonical::serialize(&Json::Object(map)));
        }
        self.inner.commit(name, op);
        Ok(())
    }

    pub fn undo(&mut self) -> Result<String, String> {
        if let Some(op) = self.inner.undo() {
            let json = op.to_json_for_hashing();
            Ok(canonical::serialize(&json))
        } else {
            Err("Cannot undo".to_owned())
        }
    }

    pub fn redo(&mut self) -> Result<String, String> {
        if let Some(op) = self.inner.redo() {
            let json = op.to_json_for_hashing();
            Ok(canonical::serialize(&json))
        } else {
            Err("Cannot redo".to_owned())
        }
    }

    pub fn state(&self) -> String {
        let json = self.inner.state.to_json();
        canonical::serialize(&json)
    }

    #[must_use]
    pub fn can_undo(&self) -> bool {
        self.inner.can_undo()
    }

    #[must_use]
    pub fn can_redo(&self) -> bool {
        self.inner.can_redo()
    }

    /// The active branch, oldest first: each entry is [version_id, label, op_name].
    /// Serialized as a canonical JSON array of arrays — the face's history panel
    /// reads this without moving the DAG.
    pub fn branch(&self) -> String {
        let rows: Vec<Json> = self
            .inner
            .branch()
            .into_iter()
            .map(|(v, label, op)| {
                Json::Array(vec![Json::String(v), Json::String(label), Json::String(op)])
            })
            .collect();
        canonical::serialize(&Json::Array(rows))
    }

    /// The folded state at a given version, canonical JSON, without moving the head.
    pub fn state_at(&self, head: &str) -> Result<String, String> {
        match self.inner.state_at(head) {
            Some(state) => Ok(canonical::serialize(&state.to_json())),
            None => Err("Unknown version".to_owned()),
        }
    }
}

#[wasm_bindgen]
pub struct LogEngine {
    inner: Log,
}

impl Default for LogEngine {
    fn default() -> Self {
        Self::new()
    }
}

#[wasm_bindgen]
impl LogEngine {
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new() -> Self {
        Self { inner: Log::new() }
    }

    /// Append one event. `fields` is a JSON object of integers (a `set`) or
    /// nulls (a `remove`); a float, a malformed shape, or a kind-law violation
    /// is rejected and nothing is written. `seq` is assigned here, never
    /// caller-side.
    pub fn append(
        &mut self,
        t: u64,
        w: &str,
        kind: &str,
        path: &str,
        fields: &str,
    ) -> Result<u32, String> {
        let writer = Writer::from_str(w)?;
        let kind = Kind::from_str(kind)?;
        let fields_json = canonical::parse(fields)?;
        let payload_json = Json::Object(BTreeMap::from([
            ("path".to_owned(), Json::String(path.to_owned())),
            ("fields".to_owned(), fields_json),
        ]));
        let payload = Payload::from_json(&payload_json)?;
        payload.check(kind)?;
        let seq = self.inner.append(t, writer, kind, payload);
        Ok(u32::try_from(seq).map_err(|_| "log exceeds 2^32 events")?)
    }

    /// The whole log as canonical NDJSON — the same spelling `fold` and `coalesce` read.
    #[must_use]
    pub fn events(&self) -> String {
        canonical::serialize_log(self.inner.events())
    }

    #[must_use]
    pub fn len(&self) -> u32 {
        u32::try_from(self.inner.len()).unwrap_or(u32::MAX)
    }

    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.inner.is_empty()
    }
}

#[wasm_bindgen]
pub fn analyze_events(log_str: &str) -> Result<String, String> {
    let events = canonical::parse_log_strict(log_str)?;
    // The Analysis queries index the event slice by op from/to (op.rs) —
    // an out-of-order or duplicate-seq log made those indices escape the
    // slice and PANIC (hostile.rs, the boundary gate; root cause routed to
    // the op lane). A canonical log is strictly seq-ordered, so an
    // unordered one is hostile input: refused by name, zero bytes.
    if !events.is_sorted_by_key(|e| e.seq) {
        return Err(canonical::serialize(&Json::Object(BTreeMap::from([(
            "rule".to_owned(),
            Json::String("analysis_unordered_log".to_owned()),
        )]))));
    }
    let op_stats = Analysis::per_op_stats(&events);
    let intervals = Analysis::inter_op_intervals(&events);
    let breakdown = Analysis::per_writer_breakdown(&events);

    let mut map = BTreeMap::new();

    let op_stats_json = Json::Array(
        op_stats
            .into_iter()
            .map(|op| {
                let mut o = BTreeMap::new();
                o.insert("id".to_owned(), Json::String(op.id));
                o.insert("name".to_owned(), Json::String(op.name));
                o.insert("duration".to_owned(), Json::Int(op.duration as i64));
                o.insert("event_count".to_owned(), Json::Int(op.event_count as i64));
                o.insert("is_gesture".to_owned(), Json::Bool(op.is_gesture));
                Json::Object(o)
            })
            .collect(),
    );
    map.insert("op_stats".to_owned(), op_stats_json);

    let intervals_json = Json::Array(
        intervals
            .into_iter()
            .map(|i| Json::Int(i as i64))
            .collect(),
    );
    map.insert("inter_op_intervals".to_owned(), intervals_json);

    let mut breakdown_map = BTreeMap::new();
    for (writer, stats) in breakdown {
        let mut s = BTreeMap::new();
        s.insert("ops_count".to_owned(), Json::Int(stats.ops_count as i64));
        s.insert("event_count".to_owned(), Json::Int(stats.event_count as i64));
        s.insert("total_duration".to_owned(), Json::Int(stats.total_duration as i64));
        breakdown_map.insert(writer.as_str().to_owned(), Json::Object(s));
    }
    map.insert("per_writer_breakdown".to_owned(), Json::Object(breakdown_map));

    Ok(canonical::serialize(&Json::Object(map)))
}

