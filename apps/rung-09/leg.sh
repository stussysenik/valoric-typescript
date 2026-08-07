#!/usr/bin/env bash
# apps/rung-09/leg.sh — the rung-09 verify.sh leg (PM-01 wires it, PROTOCOL
# §3). Runs the red-first gate (ts/test-rung-09.ts), builds the app, proves
# the refusals are named and the solve is deterministic, and prints its
# PROVED line.
set -euo pipefail
cd "$(dirname "$0")"

if ! node --experimental-strip-types --test ../../ts/test-rung-09.ts > /dev/null 2>&1; then
  echo "NOT PROVEN: rung 09 — the red-first gate failed"
  exit 1
fi

bash build.sh > /dev/null

for needle in rung09_constraint_kind rung09_solved_geometry rung09_layout_unsolvable rung09_physics rung09_orphan_constraint rung09_constraint_on_constraint rung09_underdetermined unregistered_source; do
  if ! grep -q "$needle" REFUSALS.md; then
    echo "NOT PROVEN: rung 09 — REFUSALS.md lacks $needle"
    exit 1
  fi
done

if ! test -d dist || ! grep -q "rung 09" index.html; then
  echo "NOT PROVEN: rung 09 — the app does not build or host"
  exit 1
fi

echo "PROVED: rung 09 — the constraint document folds grammar-valid, the cold solver is deterministic (same document + same width = same solved geometry, i64-only), the eight refusals are named byte-neutral, the log carries constraint events only (T30), the emit is a projection of the solve, and reload replays byte-identically (T23). Visual verdict stays NOT PROVEN (user gate)"
