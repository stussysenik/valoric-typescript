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
  else
    printf '  FAIL  %s\n' "$label"
    fail=1
  fi
}

# --- TypeScript -------------------------------------------------------------
if compgen -G 'ts/**/*.ts' > /dev/null || compgen -G 'ts/*/src/*.ts' > /dev/null; then
  run 'pnpm check (oxlint + tsc --noEmit)' pnpm check
else
  notproven+=('TypeScript: no source under ts/ — pnpm check not run (tasks.md §10)')
fi

# --- Rust -------------------------------------------------------------------
run 'cargo clippy -D warnings' cargo clippy --workspace --all-targets -- -D warnings
run 'cargo test' cargo test --workspace
run 'cargo build --target wasm32-unknown-unknown' \
  cargo build --workspace --target wasm32-unknown-unknown

# The WASM leg of §3.2 — the same tests/fold.rs, executed as wasm32 under node.
if command -v wasm-pack > /dev/null && command -v node > /dev/null; then
  run 'wasm-pack test --node (fold on wasm32)' wasm-pack test --node core
else
  notproven+=('WASM replay determinism: wasm-pack or node absent — the wasm leg of tasks.md §3.2 did NOT run')
fi

# --- What this run did not prove -------------------------------------------
notproven+=(
  'Events and the append-only log: seq density and the absent mutation API are tested;'
  '  durability, on-disk persistence, and concurrent appenders are NOT PROVEN (tasks.md §2)'
  'Deterministic fold: timestamp-scramble, 100x replay, and a cross-leg byte fingerprint'
  '  are proved on native and wasm32. Fold performance is NOT PROVEN — no log above 600'
  '  events has been folded and nothing is timed until tasks.md §9'
  'Coalescing, ops, version DAG: not implemented (tasks.md §4-6)'
  'Canonical serialization and DOCS/FORMAT.md: not written (tasks.md §7)'
  'Structural sharing: NOT PROVEN — the fold rebuilds the whole State every call (tasks.md §3.3)'
  'State::canonical is a comparison rendering, not the wire format; RFC 8785 canonical'
  '  JSON and a third-party-parsable DOCS/FORMAT.md are NOT WRITTEN (tasks.md §7)'
  '36,000-event capacity bound: not measured (tasks.md §9)'
  'The face: no surface exists; no visual gate is self-certifiable (CLAUDE.md §5)'
)

printf '\n=== NOT PROVEN ===\n'
for line in "${notproven[@]}"; do printf '  - %s\n' "$line"; done

printf '\n'
if [ "$fail" -ne 0 ]; then
  printf 'verify: FAIL\n'
  exit 1
fi
printf 'verify: PASS (bounded by the NOT PROVEN list above)\n'
