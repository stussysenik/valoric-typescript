#!/usr/bin/env bash
# verify_direct_create.sh — the haxe-unification 1.5 gate. The first
# direct-creation benchmark: one document walked through the workspace
# seam's own settle path in the first-time-builder order — create a
# component, connect it, change layout, undo it, publish offline — measured
# per verb, within the budget envelope, and recorded as the user review
# packet (apps/direct-create/review-packet/). The packet is evidence for
# the user, never a verdict: the visual judgment of the served face and the
# same cycle on the pinned Haxe face stay NOT PROVEN lines (Face Law §9.1).
set -uo pipefail
cd "$(dirname "$0")"

# pkg guard: a fresh clone has no WASM build; build it once.
if [ ! -f core/pkg/valoric_core.js ]; then
  wasm-pack build core --target nodejs --out-dir pkg || exit 1
fi

echo "--- leg A: direct-creation benchmark (node) ---"
mkdir -p scratch/gate
node --experimental-strip-types ts/measure-direct-create.ts | tee scratch/gate/direct-create.out || exit 1

echo "--- leg B: benchmark lines ---"
grep -q '^Direct Create: .* events / .* ops, create .*ms, connect .*ms, layout .*ms, undo .*ms, publish .*ms, fingerprint [0-9]*$' scratch/gate/direct-create.out \
  || { echo "gate line missing or malformed"; exit 1; }
grep -q '^create: ok$' scratch/gate/direct-create.out \
  || { echo "contract line missing: create"; exit 1; }
grep -q '^connect: ok$' scratch/gate/direct-create.out \
  || { echo "contract line missing: connect"; exit 1; }
grep -q '^layout: ok x=240$' scratch/gate/direct-create.out \
  || { echo "contract line missing: layout"; exit 1; }
grep -q '^undo: ok x back to 12, log keeps [0-9]* events, redo available$' scratch/gate/direct-create.out \
  || { echo "contract line missing: undo"; exit 1; }
grep -q '^publish: ok .* deterministic, offline, fingerprint [0-9]*$' scratch/gate/direct-create.out \
  || { echo "contract line missing: publish"; exit 1; }
grep -q '^NOT PROVEN: ' scratch/gate/direct-create.out \
  || { echo "honesty line missing"; exit 1; }

echo "--- leg C: review packet recorded ---"
test -f apps/direct-create/review-packet/packet.json \
  || { echo "packet missing: packet.json"; exit 1; }
test -f apps/direct-create/review-packet/REVIEW.md \
  || { echo "packet missing: REVIEW.md"; exit 1; }
test -f apps/direct-create/review-packet/app.jsx \
  || { echo "packet missing: the served face"; exit 1; }

echo "OK: first-time-builder cycle direct — create, connect, layout, undo, publish offline; packet recorded"
