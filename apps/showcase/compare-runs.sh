#!/usr/bin/env bash
# GS-6: two-run comparison — the smallest measurement of "does the generation
# compound" (the dogfood rollout, SR-7.3). Journals two showcase runs against
# *different* briefs and prints acceptance per model. Exits 0: the gate is the
# mechanical comparison; the verdict is user-owned (Face Law §9).
#
# Offline-deterministic: VALORIC_MOCK=1 forces the keyless MOCK_TAPE, so this
# never touches a live API. Run from the repo root.
set -euo pipefail

cd "$(dirname "$0")/../.."

export VALORIC_MOCK=1

echo "GS-6 compare-runs (two-run baseline, offline-deterministic)"
node --experimental-strip-types ts/showcase/compare-runs.ts
echo "COMPARE_OK"
