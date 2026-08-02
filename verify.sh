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
  run 'TypeScript test' node --experimental-strip-types --test ts/test.ts || ts_ok=0
  if [ "$ts_ok" -eq 1 ]; then
    printf '  PROVED: an edit made in any of the three verbs is the same event on the same document, and the other two see it immediately (one edit, one document, three readers, no bridge)\n'
  else
    notproven+=('Three verbs, one document: the TypeScript test leg FAILED — the claim is NOT proven')
  fi
else
  notproven+=('TypeScript: no source under ts/ — pnpm check not run (tasks.md §10)')
fi

# --- Rust -------------------------------------------------------------------
run 'cargo clippy -D warnings' cargo clippy --workspace --all-targets -- -D warnings
run 'cargo test' cargo test --workspace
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
    if curl -fsS http://127.0.0.1:4173/ 2>/dev/null | grep -q 'id="app"'; then ok=1; break; fi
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
  'Events and the append-only log: seq density and the absent mutation API are tested;'
  '  durability, on-disk persistence, and concurrent appenders are NOT PROVEN (tasks.md §2)'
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
