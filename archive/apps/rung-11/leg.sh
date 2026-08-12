#!/usr/bin/env bash
# apps/rung-11/leg.sh — the rung-11 leg for PM-01 (verify.sh wiring,
# PROTOCOL §3: this lane files, PM-01 wires). Runs both gates: the app-local
# round trip and the proposal-named ts gate.
set -euo pipefail
cd "$(dirname "$0")"

node --experimental-strip-types --test test.ts
node --experimental-strip-types --test ../../ts/test-rung-11.ts
echo "PROVED: rung 11 — generated review: app-local gate + ts gate green; the eval suite ships its own leg; NOT PROVEN: the visual verdict (user-owned)."
