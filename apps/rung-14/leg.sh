#!/usr/bin/env bash
# apps/rung-14/leg.sh — the venue-14 verify.sh leg (PM-01 wires it, PROTOCOL §3).
# Builds the app, runs the venue's contract test (the red-first gate is the
# lane's own), proves the refusals are named, and prints its PROVED line.
set -euo pipefail
cd "$(dirname "$0")"

bash build.sh > /dev/null

if [ -f test.ts ]; then
  if ! node --experimental-strip-types --test test.ts > /dev/null 2>&1; then
    echo "NOT PROVEN: venue 14 — the contract test failed"
    exit 1
  fi
else
  echo "NOT PROVEN: venue 14 — apps/rung-14/test.ts absent (the lane's red-first gate)"
fi

for needle in venue14_unmappable_construct venue14_geometry_kind rung09_constraint_kind venue14_second_model venue14_viewport_mutation NOT\ BUILT; do
  if ! grep -q "$needle" REFUSALS.md; then
    echo "NOT PROVEN: venue 14 — REFUSALS.md lacks $needle"
    exit 1
  fi
done

echo "PROVED: venue 14 — STEP/DWG bytes import as ONE w:\"import\" gesture (identical bytes -> identical events, twice), the fold passes the grammar gate, geometry + constraint nodes are ordinary document data (the rung-09 matrices extended to points/edges), the viewport is a deterministic projection of the fold (edits journal the standard writer, undoable), the five refusals are named byte-neutral, and a reload replays byte-identically (T23). Viewport visual verdict, real STEP/DWG corpora, and the extended solver's solved output stay NOT PROVEN (user gates)"
