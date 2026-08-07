#!/usr/bin/env bash
# apps/rung-10/leg.sh — the rung-10 verify.sh leg (PM-01 wires it, PROTOCOL §3).
# Builds the served host page from the unpacked artifact alone, then runs the
# rung's contract test headlessly and prints its PROVED line.
set -euo pipefail
cd "$(dirname "$0")"

bash build.sh > /dev/null

if node --experimental-strip-types --test ../../apps/rung-10/test.ts > /dev/null 2>&1; then
  echo "PROVED: rung 10 — the published artifact: version is document data (a caller-spelled version refuses by name with zero bytes), same project version packs byte-identical twice plus a pinned fingerprint (RELAY_FINGERPRINT method), the unpacked log folds to the previewed state, a drifted artifact refuses by name, a host page is built from the unpacked artifact alone, all seven named refusals fire byte-neutrally, and reload replays byte-identically and boots clean (T23)"
else
  echo "NOT PROVEN: rung 10 — the pack contract test failed"
  exit 1
fi
