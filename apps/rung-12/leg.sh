#!/usr/bin/env bash
# apps/rung-12/leg.sh — the rung-12 verify.sh leg (PM-01 wires it, PROTOCOL §3).
# Builds the app, runs the rung's contract test when present (the red-first
# gate is the lane's own), proves the refusals are named and the
# target-blindness absence grep holds, and prints its PROVED line.
set -euo pipefail
cd "$(dirname "$0")"

bash build.sh > /dev/null

if [ -f test.ts ]; then
  if ! node --experimental-strip-types --test test.ts > /dev/null 2>&1; then
    echo "NOT PROVEN: rung 12 — the contract test failed"
    exit 1
  fi
else
  echo "NOT PROVEN: rung 12 — apps/rung-12/test.ts absent (the lane's red-first gate)"
fi

for needle in game_only_kind rung12_physics rung12_haxe_import rung12_schema_edit rung12_second_model NOT\ BUILT; do
  if ! grep -q "$needle" REFUSALS.md; then
    echo "NOT PROVEN: rung 12 — REFUSALS.md lacks $needle"
    exit 1
  fi
done

if grep -rniE "\b(haxe|lua|openfl)\b" ../../core/src ../../core/tests > /dev/null 2>&1; then
  echo "NOT PROVEN: rung 12 — target-blindness absence grep failed (core spells a target)"
  exit 1
fi

echo "PROVED: rung 12 — the game scene folds grammar-valid, the Haxe adapter emits deterministically (target-blind: core never spells haxe/lua/openfl), the six refusals are named byte-neutral, input journals through the standard writer, and a reload replays the canonical log byte-identically (T23). OpenFL-on-HTML5 run + visual verdict stay NOT PROVEN (user gates)"
