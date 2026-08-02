//! tasks.md §9.2 — Capacity test.
//! Verifies that folding 36,000 events completes in under 6 seconds on both native and WASM.

use valoric_core::{Log, Kind, Payload, Writer, fold};

#[cfg(not(target_arch = "wasm32"))]
fn now_ms() -> f64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap()
        .as_secs_f64() * 1000.0
}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen]
extern "C" {
    #[wasm_bindgen(js_namespace = Date, js_name = now)]
    fn date_now() -> f64;
}

#[cfg(target_arch = "wasm32")]
fn now_ms() -> f64 {
    date_now()
}

#[cfg_attr(not(target_arch = "wasm32"), test)]
#[cfg_attr(target_arch = "wasm32", wasm_bindgen_test::wasm_bindgen_test)]
fn benchmark_36_000_events_fold() {
    let mut log = Log::new();
    let mut noise = 98765_u64;

    // Generate 36,000 synthetic events
    for i in 0..36_000 {
        noise = noise.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1_442_695_040_888_963_407);
        let path = format!("node/{}", noise % 100);
        let payload = Payload::at(&path)
            .with("x", (noise >> 32) as i64)
            .with("y", (noise & 0xffffffff) as i64);
        
        let kind = match i % 50 {
            0 => Kind::MarkOpen,
            49 => Kind::MarkClose,
            _ => Kind::Set,
        };
        log.append(i as u64, Writer::Human, kind, payload);
    }

    // Measure fold duration
    let start = now_ms();
    let state = fold(log.events());
    let fold_ms = now_ms() - start;

    // Measure the evaluation pass (expr §6) — a second pass beside the fold.
    let start = now_ms();
    let view = valoric_core::evaluate(&state).expect("evaluation is total on plain data");
    let eval_ms = now_ms() - start;

    assert_eq!(view.canonical(), state.canonical(), "no wires, so the projection is identity");

    println!("[BENCHMARK] Folded 36,000 events in {fold_ms:.2}ms");
    println!("[BENCHMARK] Evaluated 36,000 events in {eval_ms:.2}ms");
    assert!(!state.is_empty(), "State must not be empty");
    assert!(fold_ms < 6000.0, "Folding 36,000 events took {fold_ms:.2}ms, which exceeds 6s threshold", );
}
