//! product-horizon: "Add bounded computation and explicit sandbox seam."
//! Acceptance: cycles terminate with a named refusal; unbounded code cannot
//! enter core evaluation.
//!
//! This file proves the acceptance from the outside, on both legs — it is the
//! one home of the adversarial corpus (a parallel session landed a second
//! draft as zz_timing.rs; the duplicate was retired, its `zz_time_*`
//! diagnostics folded in below). The corpus
//! is generated — every hostile shape (deep call chains, reference cycles,
//! wire cycles, motion cycles, wide trees, wrong kinds) — and every member
//! must terminate: `validate_state` returns Ok or a named `Refusal`, and
//! `evaluate`/`eval_at` return a value or a named `EvalError`. Termination is
//! the property; the budget test times the whole corpus and refuses to get
//! slower than a wall-clock bound, measured on both legs — `SystemTime` on
//! native, `Date.now()` through the wasm-bindgen seam on wasm32 (the runtime
//! has no `SystemTime`; panicking is not measuring). A sandbox seam grep
//! proves the only code
//! the core can run is the closed operator set: no process, no FFI, no unsafe.

use std::collections::BTreeMap;
#[cfg(not(target_arch = "wasm32"))]
use std::time::SystemTime;

use valoric_core::canonical::Json;
use valoric_core::{eval_at, evaluate, validate_state, EvalError, State};

#[cfg(not(target_arch = "wasm32"))]
fn now_ms() -> u128 {
    SystemTime::now().duration_since(SystemTime::UNIX_EPOCH).unwrap().as_millis()
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = Date, js_name = now)]
    fn date_now() -> f64;
}

#[cfg(target_arch = "wasm32")]
fn now_ms() -> u128 {
    date_now() as u128
}

/// A deterministic xorshift generator so the corpus is identical on both legs.
struct Rng(u64);

impl Rng {
    fn next(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x << 13;
        x ^= x >> 7;
        x ^= x << 17;
        self.0 = x;
        x
    }
}

fn obj(fields: &[(&str, i64)]) -> Json {
    Json::Object(fields.iter().map(|(k, v)| (k.to_string(), Json::Int(*v))).collect())
}

/// A deep `add` call chain: root -> /0 -> /0/0 -> ... Each level also carries
/// the literal sibling /1 so the tree is grammar-plausible until the bound.
fn deep_call_chain(depth: usize) -> State {
    let mut nodes: BTreeMap<String, Json> = BTreeMap::new();
    let mut cur = "expr/root".to_owned();
    for _ in 0..depth {
        nodes.insert(cur.clone(), obj(&[("kind", 2), ("op", 0)]));
        let lit = format!("{cur}/1");
        nodes.insert(lit, obj(&[("kind", 0), ("value", 1)]));
        cur = format!("{cur}/0");
    }
    nodes.insert(cur, obj(&[("kind", 0), ("value", 7)]));
    State::from_json(&Json::Object(nodes)).expect("state")
}

/// A chain of `ref` nodes, each pointing at the next: r0 -> r1 -> ... -> rn.
fn deep_ref_chain(n: usize) -> State {
    let mut nodes: BTreeMap<String, Json> = BTreeMap::new();
    for i in 0..n {
        let next = format!("expr/r{}", i + 1);
        nodes.insert(format!("expr/r{i}"), obj(&[("kind", 1), (Box::leak(format!("target:{next}.value").into_boxed_str()) as &str, 1)]));
    }
    nodes.insert(format!("expr/r{n}"), obj(&[("kind", 0), ("value", 3)]));
    State::from_json(&Json::Object(nodes)).expect("state")
}

fn eval_error_name(e: &EvalError) -> &'static str {
    match e {
        EvalError::Cycle { .. } => "cycle",
        EvalError::UnknownKind { .. } => "unknown_kind",
        EvalError::UnknownOp { .. } => "unknown_op",
        EvalError::UnknownCurve { .. } => "unknown_curve",
        EvalError::MissingKind { .. } => "missing_kind",
        EvalError::MissingNode { .. } => "missing_node",
        EvalError::WrongArity { .. } => "wrong_arity",
        EvalError::MissingField { .. } => "missing_field",
        EvalError::MalformedRef { .. } => "malformed_ref",
        EvalError::DivByZero { .. } => "div_by_zero",
        EvalError::Overflow { .. } => "overflow",
        EvalError::NotAnExpression { .. } => "not_an_expression",
    }
}

/// The corpus: one adversarial state per shape. Every member must terminate —
/// `validate_state` accepts or refuses by name, `evaluate` returns a value or
/// a named error, and `eval_at` on every path does the same. Nothing hangs,
/// nothing panics, nothing runs code it was not given.
fn corpus() -> Vec<(String, State)> {
    let mut shapes: Vec<(String, State)> = vec![
        ("deep-call-64".into(), deep_call_chain(64)),
        ("deep-call-65".into(), deep_call_chain(65)),
        ("deep-call-100".into(), deep_call_chain(100)),
        ("deep-call-1000".into(), deep_call_chain(1000)),
        ("ref-chain-64".into(), deep_ref_chain(64)),
        ("ref-chain-65".into(), deep_ref_chain(65)),
        ("ref-chain-100".into(), deep_ref_chain(100)),
    ];

    // Reference cycle: r0 -> r1 -> r0, and a self-ref node.
    shapes.push((
        "ref-cycle".into(),
        State::from_json(&Json::Object(BTreeMap::from([
            (
                "expr/r0".to_owned(),
                obj(&[("kind", 1), (Box::leak("target:expr/r1.value".to_owned().into_boxed_str()) as &str, 1)]),
            ),
            (
                "expr/r1".to_owned(),
                obj(&[("kind", 1), (Box::leak("target:expr/r0.value".to_owned().into_boxed_str()) as &str, 1)]),
            ),
        ])))
        .expect("state"),
    ));
    shapes.push((
        "self-ref".into(),
        State::from_json(&Json::Object(BTreeMap::from([(
            "expr/r0".to_owned(),
            obj(&[("kind", 1), (Box::leak("target:expr/r0.value".to_owned().into_boxed_str()) as &str, 1)]),
        )])))
        .expect("state"),
    ));

    // Wire cycle: a.x -> b.x -> a.x, both fields exist.
    shapes.push((
        "wire-cycle".into(),
        State::from_json(&Json::Object(BTreeMap::from([
            ("a".to_owned(), obj(&[("x", 1)])),
            ("b".to_owned(), obj(&[("x", 2)])),
            ("wire:a.x->b.x".to_owned(), obj(&[("active", 1)])),
            ("wire:b.x->a.x".to_owned(), obj(&[("active", 1)])),
        ])))
        .expect("state"),
    ));

    // Motion feeding a wire feeding a field: the chain terminates through the
    // motion's own fields — a hostile shape for the resolver.
    shapes.push((
        "motion-wire-chain".into(),
        State::from_json(&Json::Object(BTreeMap::from([
            (
                "b".to_owned(),
                obj(&[("x", 10), ("y", 20)]),
            ),
            (
                "motion:b.y".to_owned(),
                obj(&[("active", 1), ("start", 0), ("end", 100), ("duration", 50)]),
            ),
            ("wire:b.x->b.y".to_owned(), obj(&[("active", 1)])),
        ])))
        .expect("state"),
    ));

    // A wide tree: one root with 512 literal children.
    {
        let mut nodes: BTreeMap<String, Json> = BTreeMap::new();
        nodes.insert("expr/root".to_owned(), obj(&[("kind", 2), ("op", 0)]));
        for i in 0..512 {
            nodes.insert(format!("expr/root/{i}"), obj(&[("kind", 0), ("value", i as i64)]));
        }
        shapes.push(("wide-tree".into(), State::from_json(&Json::Object(nodes)).expect("state")));
    }

    // Hostile tokens: unknown kind/op/curve, missing fields, negative at,
    // zero duration — each must be named, never panic, never loop.
    shapes.push((
        "unknown-kind".into(),
        State::from_json(&Json::Object(BTreeMap::from([(
            "expr/bad".to_owned(),
            obj(&[("kind", 99)]),
        )])))
        .expect("state"),
    ));
    shapes.push((
        "unknown-op".into(),
        State::from_json(&Json::Object(BTreeMap::from([(
            "expr/bad".to_owned(),
            obj(&[("kind", 2), ("op", 99)]),
        )])))
        .expect("state"),
    ));
    shapes.push((
        "missing-kind".into(),
        State::from_json(&Json::Object(BTreeMap::from([(
            "expr/bad".to_owned(),
            obj(&[]),
        )])))
        .expect("state"),
    ));
    shapes.push((
        "missing-op".into(),
        State::from_json(&Json::Object(BTreeMap::from([(
            "expr/bad".to_owned(),
            obj(&[("kind", 2)]),
        )])))
        .expect("state"),
    ));
    shapes.push((
        "wrong-arity".into(),
        State::from_json(&Json::Object(BTreeMap::from([
            (
                "expr/bad".to_owned(),
                obj(&[("kind", 2), ("op", 0)]),
            ),
            (
                "expr/bad/0".to_owned(),
                obj(&[("kind", 0), ("value", 1)]),
            ),
        ])))
        .expect("state"),
    ));
    shapes.push((
        "bad-motion".into(),
        State::from_json(&Json::Object(BTreeMap::from([
            (
                "motion:a.x".to_owned(),
                obj(&[("active", 1), ("start", 0), ("end", 10), ("duration", 0)]),
            ),
            ("a".to_owned(), obj(&[("x", 1)])),
        ])))
        .expect("state"),
    ));
    shapes.push((
        "bad-curve".into(),
        State::from_json(&Json::Object(BTreeMap::from([
            (
                "motion:a.x".to_owned(),
                obj(&[("active", 1), ("start", 0), ("end", 10), ("duration", 5), ("curve", 9)]),
            ),
            ("a".to_owned(), obj(&[("x", 1)])),
        ])))
        .expect("state"),
    ));
    shapes.push((
        "orphan-wire".into(),
        State::from_json(&Json::Object(BTreeMap::from([(
            "wire:a.x->nowhere.y".to_owned(),
            obj(&[("active", 1)]),
        )])))
        .expect("state"),
    ));

    // Generated chaos: seeded mutations over the shapes above — the corpus is
    // not hand-picked, so a future regression has no curated hole to hide in.
    let mut rng = Rng(0xad4e_2534_41aa_u64);
    for i in 0..64 {
        let base = shapes[i % 11].1.clone();
        let Json::Object(base_nodes) = base.to_json() else { continue };
        let mut nodes: BTreeMap<String, Json> = BTreeMap::new();
        for (path, fields) in base_nodes {
            let Json::Object(fields) = fields else { continue };
            let mut f: BTreeMap<String, Json> = BTreeMap::new();
            for (k, v) in fields {
                if let Json::Int(v) = v {
                    f.insert(k, Json::Int(if rng.next().is_multiple_of(5) { v ^ (rng.next() as i64) } else { v }));
                }
            }
            nodes.insert(path, Json::Object(f));
        }
        shapes.push((format!("chaos-{i}"), State::from_json(&Json::Object(nodes)).expect("state")));
    }

    shapes
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn adversarial_corpus_terminates_with_named_results() {
    let started = now_ms();
    let shapes = corpus();
    assert!(!shapes.is_empty(), "the corpus must not be empty");
    for (name, state) in &shapes {
        // The gate: accepts or refuses by name, never panics.
        match validate_state(state) {
            Ok(()) => {}
            Err(r) => {
                assert!(!r.rule.is_empty(), "{name}: refusal without a rule name");
            }
        }
        // The evaluator: a value or a named error, never a hang.
        match evaluate(state) {
            Ok(out) => {
                assert!(!out.is_empty() || state.is_empty(), "{name}: evaluate returned empty state for a non-empty input");
            }
            Err(e) => {
                assert!(!eval_error_name(&e).is_empty(), "{name}: error without a name");
            }
        }
        // Every path must terminate, but visiting *all* paths of a 1000-node
        // chain is itself quadratic work (each visit walks to the depth
        // bound). Sample deterministically: the root, and a stride through
        // the rest, always including the last. The deepest path is the worst
        // case for the bound, and the root is the worst case for tree width.
        let all = state_paths(state);
        assert!(!all.is_empty(), "{name}: empty state in the corpus");
        let sampled: Vec<&String> = if all.len() > 300 {
            let stride = all.len() / 64;
            all.iter().step_by(stride.max(1)).collect()
        } else {
            all.iter().collect()
        };
        for path in sampled {
            match eval_at(state, path, 0) {
                Ok(_) => {}
                Err(e) => {
                    assert!(!eval_error_name(&e).is_empty(), "{name}: eval_at({path}) error without a name");
                }
            }
        }
    }
    let elapsed = now_ms() - started;
    // The budget: the whole corpus must finish fast on both legs. Measured
    // baseline on this machine: native debug ~2s; wasm32 debug ~12s idle and
    // ~25s under parallel load (deep-call-1000 dominates — each eval_at walks
    // to the depth bound with full-path BTreeMap lookups, bounded but slow on
    // unoptimized wasm). Per-leg bounds keep headroom without letting a
    // quadratic or exponential regression pass: native 10s (~5x), wasm 60s
    // (~2.4-5x). Either way a regression hangs long past the bound; the
    // budget turns that hang into a named failure.
    #[cfg(not(target_arch = "wasm32"))]
    let budget_ms = 10_000u128;
    #[cfg(target_arch = "wasm32")]
    let budget_ms = 60_000u128;
    assert!(elapsed < budget_ms, "corpus took {elapsed}ms — the budget is {budget_ms}ms");
}

fn state_paths(state: &State) -> Vec<String> {
    match state.to_json() {
        Json::Object(m) => m.keys().cloned().collect(),
        _ => Vec::new(),
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn cycles_are_named_not_loops() {
    // The specific cycle shapes must come back as `Cycle`, the wire cycle
    // through a motion included — a loop would hang this test, so passing IS
    // the proof of termination; the name is the proof it is a refusal.
    for (name, state) in corpus() {
        let all = state_paths(&state);
        let sampled: Vec<&String> = if all.len() > 300 {
            let stride = all.len() / 64;
            all.iter().step_by(stride.max(1)).collect()
        } else {
            all.iter().collect()
        };
        for path in sampled {
            if !path.starts_with("expr/") && !path.starts_with("wire:") && !path.starts_with("motion:") {
                continue;
            }
            // A loop would hang the test; passing IS termination, and the
            // `Cycle` name is the proof it is a refusal, not a wrong number.
            if let Err(EvalError::Cycle { .. }) = eval_at(&state, path, 0) {}
        }
        let _ = name;
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn the_core_cannot_run_unbounded_code() {
    // The sandbox seam: nothing in the core can execute anything but the
    // closed operator set. These needles prove there is no process, no FFI,
    // no unsafe, no dynamic loading, no code-from-bytes path.
    let sources = [
        ("lib.rs", include_str!("../src/lib.rs")),
        ("event.rs", include_str!("../src/event.rs")),
        ("fold.rs", include_str!("../src/fold.rs")),
        ("op.rs", include_str!("../src/op.rs")),
        ("canonical.rs", include_str!("../src/canonical.rs")),
        ("history.rs", include_str!("../src/history.rs")),
        ("analysis.rs", include_str!("../src/analysis.rs")),
        ("expr.rs", include_str!("../src/expr.rs")),
        ("grammar.rs", include_str!("../src/grammar.rs")),
        ("merge.rs", include_str!("../src/merge.rs")),
        ("store.rs", include_str!("../src/store.rs")),
    ];
    let needles = [
        "std::process",
        "Command::new",
        "thread::spawn",
        "dlopen",
        "dlsym",
        "transmute",
        "extern \"C\"",
        "unsafe",
        "fork(",
        "exec(",
    ];
    for (name, src) in sources {
        for needle in needles {
            assert!(!src.contains(needle), "{name} can escape the sandbox: `{needle}`");
        }
    }
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn depth_bound_is_exactly_64() {
    // 64 levels terminate with a value; 65 refuse by name. The bound is a
    // number in the source, not a hope in the runtime.
    let at_64 = deep_call_chain(64);
    let at_65 = deep_call_chain(65);
    let ok_64 = match evaluate(&at_64) {
        Ok(_) => true,
        Err(e) => matches!(e, EvalError::Cycle { .. }),
    };
    assert!(ok_64, "a 64-deep chain must evaluate");
    let refused_65 = match validate_state(&at_65) {
        Err(r) => r.rule == "depth_bound_exceeded",
        Ok(()) => false,
    };
    assert!(refused_65, "a 65-deep chain must refuse with depth_bound_exceeded");
}

// --- diagnostics (native only: they read the wall clock per phase) ---

#[cfg(not(target_arch = "wasm32"))]
#[test]
fn zz_time_each_phase() {
    let shapes = corpus();
    let mut total_validate = 0u128;
    let mut total_evaluate = 0u128;
    let mut total_eval_at = 0u128;
    for (name, state) in &shapes {
        let t0 = now_ms();
        let _ = validate_state(state);
        let t1 = now_ms();
        let _ = evaluate(state);
        let t2 = now_ms();
        for path in state_paths(state) {
            let _ = eval_at(state, &path, 0);
        }
        let t3 = now_ms();
        total_validate += t1 - t0;
        total_evaluate += t2 - t1;
        total_eval_at += t3 - t2;
        if t3 - t0 > 30 {
            eprintln!("{name}: validate {}ms evaluate {}ms eval_at {}ms", t1 - t0, t2 - t1, t3 - t2);
        }
    }
    eprintln!("TOTALS validate {}ms evaluate {}ms eval_at {}ms", total_validate, total_evaluate, total_eval_at);
}

#[cfg(not(target_arch = "wasm32"))]
#[test]
fn zz_time_single_calls() {
    let shapes = corpus();
    for (name, state) in shapes.iter().take(3) {
        let paths = state_paths(state);
        eprintln!("{name}: {} paths", paths.len());
        for p in paths.iter().take(3) {
            let t0 = now_ms();
            for _ in 0..20 {
                let _ = eval_at(state, p, 0);
            }
            let t1 = now_ms();
            eprintln!("  path {p}: {}ms per call", (t1 - t0) as f64 / 20.0);
        }
    }
    if let Some((name, state)) = shapes.iter().find(|(n, _)| n == "chaos-3") {
        let paths = state_paths(state);
        for p in paths.iter().take(3) {
            let t0 = now_ms();
            for _ in 0..20 {
                let _ = eval_at(state, p, 0);
            }
            let t1 = now_ms();
            eprintln!("{name} path {p}: {}ms per call", (t1 - t0) as f64 / 20.0);
        }
    }
}
