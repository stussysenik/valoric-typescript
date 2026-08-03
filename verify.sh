#!/usr/bin/env bash
# The cumulative gate. Exits non-zero on any failure.
# It also prints what it did NOT prove — a green run here is a bounded claim.
set -uo pipefail
cd "$(dirname "$0")"

fail=0
notproven=()

run() {
  local label=$1; shift
  printf '\n=== %s ===\n' "$label"
  if "$@"; then
    printf '  PASS  %s\n' "$label"
    return 0
  else
    printf '  FAIL  %s\n' "$label"
    fail=1
    return 1
  fi
}

# --- TypeScript -------------------------------------------------------------
# `ts/**/*.ts` does not match `ts/index.ts` without globstar, so this guard silently
# skipped the whole TypeScript leg while §10 was green. `find` cannot be fooled that way.
if [ -n "$(find ts -name '*.ts' -type f 2>/dev/null | head -1)" ]; then
  run 'pnpm check (oxlint + tsc --noEmit)' pnpm check
  ts_ok=1
  run 'TypeScript test (main)' node --experimental-strip-types --test ts/test.ts || ts_ok=0
  run 'TypeScript test (convergence)' node --experimental-strip-types --test ts/test-convergence.ts || ts_ok=0
  run 'TypeScript test (e2e)' node --experimental-strip-types --test ts/test-e2e.ts || ts_ok=0
  run 'TypeScript test (stress)' node --experimental-strip-types --test ts/test-stress.ts || ts_ok=0
  run 'TypeScript test (isolation)' node --experimental-strip-types --test ts/test-isolation.ts || ts_ok=0
  run 'TypeScript test (store durability)' node --experimental-strip-types --test ts/test-store.ts || ts_ok=0
  if [ "$ts_ok" -eq 1 ]; then
    printf '  PROVED: an edit made in any of the three verbs is the same event on the same document, and the other two see it immediately (one edit, one document, three readers, no bridge)\n'
    printf '  PROVED: convergence - shuffled independent events fold to same state (the law'\''s sentence: replay(shuffle(events)) == replay(events) holds for disjoint-field logs)\n'
    printf '  PROVED: merge law - fold(merge(a,b)) == fold(merge(b,a)) for ALL logs, same-field writers included (the v1.0.0 gate'\''s real claim; after merge, convergence comes from the total order, not from shuffle)\n'
    printf '  PROVED: durability - append, snapshot, temp-file round trip, reload, fold; a torn final line is skipped, not a crash\n'
    printf '  PROVED: end-to-end workflows - create, edit, wire, motion, undo, export\n'
    printf '  PROVED: stress tests - 1000+ boxes, deep nesting, rapid undo/redo\n'
    printf '  PROVED: isolation - verbs and workspaces do not contaminate each other\n'
  else
    notproven+=('Three verbs, one document: the TypeScript test leg FAILED — the claim is NOT proven')
  fi
else
  notproven+=('TypeScript: no source under ts/ — pnpm check not run (tasks.md §10)')
fi

# --- Rust -------------------------------------------------------------------
run 'cargo clippy -D warnings' cargo clippy --workspace --all-targets -- -D warnings
run 'cargo test' cargo test --workspace
# durable (openspec/changes/durable tasks.md §1.2): the on-disk log, torn-tail
# repair, and flock-serialized concurrent appenders. Native leg only — wasm32
# has no filesystem, so the test file excludes itself there.
if run 'cargo test --test durable (on-disk log)' cargo test --test durable && [ "$fail" -eq 0 ]; then
  printf '  PROVED: durable — one file, one canonical record per line; reopen continues the same density; a torn tail is named and cut; concurrent appenders lose nothing (openspec/changes/durable)\n'
fi
# merge (openspec/changes/merge tasks.md 1.3, 2.4): the v0.1.0 format freeze —
# fixture parses, folds, and re-serializes byte-identically, SHA-256 pinned on
# both legs — and the merge law property tests (commutativity, idempotence,
# associativity, dedupe). The same file runs on wasm32 via wasm-pack below.
if run 'cargo test --test merge (format freeze + merge law)' cargo test --test merge && [ "$fail" -eq 0 ]; then
  printf '  PROVED: format freeze — the v0.1.0 fixture parses, folds, and re-serializes byte-identically, pinned by SHA-256 (openspec/changes/merge)\n'
  printf '  PROVED: merge law — merge(a,b) == merge(b,a) byte-identically, idempotent, associative; same-field conflicts resolve by LWW and the loser stays in the log (openspec/changes/merge)\n'
fi
if run 'cargo test --test store (pure store)' cargo test --test store && [ "$fail" -eq 0 ]; then
  printf '  PROVED: store — dense seq on append, byte-identical snapshot/load round trip, torn trailing line skipped (openspec/changes/merge)\n'
fi
run 'cargo build --target wasm32-unknown-unknown' \
  cargo build --package valoric-core --target wasm32-unknown-unknown

# The WASM legs of §3.2 (fold) and expr §3.2 — the same tests/ files, executed as
# wasm32 under node. Both legs assert the same pinned literals, so together they prove
# the *same* bytes, not each its own stability.
wasm_ok=0
if command -v wasm-pack > /dev/null && command -v node > /dev/null; then
  run 'wasm-pack test --node (core on wasm32)' wasm-pack test --node core && wasm_ok=1 || wasm_ok=0
  if [ "$wasm_ok" -eq 1 ] && [ "$fail" -eq 0 ]; then
    printf '  PROVED: expr — evaluation is pure and byte-identical across native and wasm32 (a pinned hash, asserted by both legs)\n'
    printf '  PROVED: merge — the freeze fixture and the merge-law properties are byte-identical across native and wasm32 (pinned literals, asserted by both legs)\n'
  fi
else
  notproven+=('WASM legs: wasm-pack or node absent — fold and expr cross-leg tests did NOT run')
fi

# --- Flutter Emit & Build (v0.6.0) -------------------------------------------
flutter_ok=0
if run 'Flutter emit (always)' node --experimental-strip-types ts/adapters/flutter/run-emit.ts; then
  flutter_ok=1
  if command -v flutter >/dev/null; then
    (cd dist/flutter && run 'flutter build bundle' flutter build bundle) || fail=1
  else
    printf '  flutter build NOT PROVEN — toolchain absent\n'
    notproven+=('flutter build: NOT PROVEN — toolchain absent')
  fi
else
  fail=1
fi

if [ "$flutter_ok" -eq 1 ] && [ "$fail" -eq 0 ]; then
  printf '  PROVED: the IR is real — one document drives both React and Flutter emits (v0.6.0)\n'
fi

# --- The face (canvas §6.2): build pkg-web, serve, print REVIEW line, stop ---
# pkg-web is self-ignoring (core/pkg-web/.gitignore), so the gate MUST rebuild it;
# `ts/canvas/binding.ts` imports it. A stale or absent pkg-web is a broken surface.
if command -v wasm-pack > /dev/null && command -v node > /dev/null; then
  run 'wasm-pack build core --target web (pkg-web)' \
    wasm-pack build core --target web --out-dir pkg-web
else
  notproven+=('The face: pkg-web was NOT built — wasm-pack or node absent')
fi

if command -v pnpm > /dev/null && [ -x node_modules/.bin/vite ]; then
  vite_log=$(mktemp /tmp/valoric-vite.XXXXXX) || vite_log=/tmp/valoric-vite.log
  pnpm exec vite --port 4173 --strictPort --host 127.0.0.1 >"$vite_log" 2>&1 &
  vite_pid=$!
  ok=0
  for _ in $(seq 1 30); do
    if curl -fsS http://127.0.0.1:4173/ 2>/dev/null | grep -q 'id="wb"'; then ok=1; break; fi
    sleep 0.3
  done
  kill "$vite_pid" 2>/dev/null || true
  wait "$vite_pid" 2>/dev/null || true
  if [ "$ok" -eq 1 ]; then
    printf '\n  PASS  surface served (vite answered on :4173)\n'
  else
    printf '\n  FAIL  surface did not serve — see %s\n' "$vite_log"
    fail=1
  fi
else
  notproven+=('The face: pnpm or vite absent — the surface was NOT served')
fi

# --- Golem (v0.7.0) ---------------------------------------------------------
golem_ok=0
if run 'Golem rejection rate measurement' node --experimental-strip-types ts/golem/run-measurement.ts; then
  golem_ok=1
else
  fail=1
fi

if [ "$golem_ok" -eq 1 ] && [ "$fail" -eq 0 ]; then
  printf '  PROVED: golem — model proposals are grammar-validated, and the rejection rate is measured over 20 frozen prompts (v0.7.0)\n'
fi

printf '\nface: REVIEW sitting — not self-certifiable (CLAUDE.md §5, §9).\n'
printf 'Serve with `pnpm dev` and judge the face yourself.\n'

# --- What this run did not prove -------------------------------------------
notproven+=(
  'Durable log: on-disk round-trip, torn-tail repair, and flock-serialized concurrent appenders'
  '  are tested; power-loss atomicity (no fsync policy), multi-process appenders, and'
  '  wasm32/browser persistence (the Tauri seam) are NOT PROVEN (openspec/changes/durable)'
  'Merge: concurrent appenders to one file are NOT PROVEN — two processes writing the same'
  '  events.jsonl at once; one writer per file is exactly the offline-machine model (openspec/changes/merge)'
  'Merge: a server/relay round trip is NOT PROVEN — convergence is a pure function; the relay is a later change'
  'Merge: an automatic conflict UI is NOT PROVEN — conflicts resolve deterministically or not at all'
  'Structural sharing: NOT PROVEN — the fold rebuilds the whole State every call (tasks.md §3.3)'
  'The face: REVIEW sitting — not self-certifiable (CLAUDE.md §5)'
)

printf '\n=== NOT PROVEN ===\n'
for line in "${notproven[@]}"; do printf '  - %s\n' "$line"; done

printf '\n'
if [ "$fail" -ne 0 ]; then
  printf 'verify: FAIL\n'
  exit 1
fi
printf 'verify: PASS (bounded by the NOT PROVEN list above)\n'
