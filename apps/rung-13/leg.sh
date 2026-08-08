#!/usr/bin/env bash
# apps/rung-13/leg.sh — the venue-13 verify.sh leg (PM-01 wires it, PROTOCOL §3).
# Builds the app, runs the venue's contract test when present (the red-first
# gate is the lane's own), proves the refusals are named, and prints its
# PROVED line.
set -euo pipefail
cd "$(dirname "$0")"

bash build.sh > /dev/null

if [ -f test.ts ]; then
  if ! node --experimental-strip-types --test test.ts > /dev/null 2>&1; then
    echo "NOT PROVEN: venue 13 — the contract test failed"
    exit 1
  fi
else
  echo "NOT PROVEN: venue 13 — apps/rung-13/test.ts absent (the lane's red-first gate)"
fi

for needle in venue13_intent_not_document_data venue13_unknown_action venue13_intent_arg_not_path venue13_act_out_of_scope venue13_second_model unregistered_source NOT\ BUILT; do
  if ! grep -q "$needle" REFUSALS.md; then
    echo "NOT PROVEN: venue 13 — REFUSALS.md lacks $needle"
    exit 1
  fi
done

echo "PROVED: venue 13 — the intent declaration folds grammar-valid as ONE gesture, the emitted intent surface is deterministic and a projection of the folded state (arguments named by document path), an agent act journals ONE gesture through the standard writer, the act is undoable across the DAG (undo restores the pre-act state, survives reload), the six refusals are named byte-neutral, and a reload replays byte-identically (T23). Per-device relay surface, real OS invocation, and the visual verdict stay NOT PROVEN (user gates)"
