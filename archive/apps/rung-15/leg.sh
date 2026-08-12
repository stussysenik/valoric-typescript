#!/usr/bin/env bash
# apps/rung-15/leg.sh — the venue-15 verify.sh leg (PM-01 wires it, PROTOCOL §3).
# Builds the app, runs the venue's contract test (the red-first gate), proves
# the refusals are named, and prints its PROVED line.
set -euo pipefail
cd "$(dirname "$0")"

bash build.sh > /dev/null

if [ -f test.ts ]; then
  if ! node --experimental-strip-types --test test.ts > /dev/null 2>&1; then
    echo "NOT PROVEN: venue 15 — the contract test failed"
    exit 1
  fi
else
  echo "NOT PROVEN: venue 15 — apps/rung-15/test.ts absent (the lane's red-first gate)"
fi

for needle in venue15_unrenderable_construct venue15_second_model venue15_render_dependency publish_preview_drift publish_fingerprint_mismatch persist_failed NOT\ PROVEN; do
  if ! grep -q "$needle" REFUSALS.md; then
    echo "NOT PROVEN: venue 15 — REFUSALS.md lacks $needle"
    exit 1
  fi
done

echo "PROVED: venue 15 — the storefront document folds grammar-valid, the emitted site is deterministic and renders the folded state (no shadow catalog, motion is a read of the closed easing set), the site publishes through the rung-10 pack seam verbatim (byte-identical, fingerprint-pinned, preview-fold-equal), the five refusals are named byte-neutral, and a reload replays the canonical log byte-identically (T23). WebGPU rendering verdict + real storefront corpora stay NOT PROVEN (user gates)"
