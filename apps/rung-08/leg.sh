#!/usr/bin/env bash
# apps/rung-08/leg.sh — the rung-08 verify.sh leg (PM-01 wires it, PROTOCOL §3).
# Builds the app, runs the rung's contract test, prints its PROVED line.
set -euo pipefail
cd "$(dirname "$0")"

bash build.sh > /dev/null

if node --experimental-strip-types --test ../../ts/test-rung-08.ts > /dev/null 2>&1; then
  echo "PROVED: rung 08 — the agent-built app: a corpus prompt proposes a whole-app document through the frozen tape, a prose-only prompt refuses by name with zero bytes, a grammar-invalid proposal refuses by name byte-neutral, an accept journals ONE w:golem gesture that folds grammar-valid, emit is deterministic, reload replays byte-identically, and undo/redo survive the accept (T29 discipline gate: raw log + FSM + seam discipline held)"
else
  echo "NOT PROVEN: rung 08 — the contract test failed"
  exit 1
fi
