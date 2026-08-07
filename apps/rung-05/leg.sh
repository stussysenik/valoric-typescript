#!/usr/bin/env bash
# apps/rung-05/leg.sh — the rung-05 verify.sh leg (PM-01 wires it, PROTOCOL §3).
# Builds the app, runs the rung's contract test, prints its PROVED line.
set -euo pipefail
cd "$(dirname "$0")"

bash build.sh > /dev/null

if node --experimental-strip-types --test test.ts > /dev/null 2>&1; then
  echo "PROVED: rung 05 — data-backed list: 8/8 contract tests green (offline-default boot, refresh journals one undoable gesture, refused tokens zero-byte + named, reload byte-identical, emit deterministic + runtime-imported)"
else
  echo "NOT PROVEN: rung 05 — the contract test failed"
  exit 1
fi
