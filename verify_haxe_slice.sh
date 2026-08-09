#!/usr/bin/env bash
# verify_haxe_slice.sh — the haxe-unification 1.3 gate. The Haxe face
# (compiled from the pinned snapshot, read-only) opens the shared document —
# Rust-folded event bytes projected to App bytes — renders the counter,
# accepts one typed edit, and refuses an invalid edit before any version
# appends.
# Leg A (node): fold the fixture, project it, prove byte-identity with the
# pin's counter.json, then write the bytes the face leg reads as "shared".
# Leg B (haxe --interp): the golden frame sections diff clean against the
# pin's own instrument, and the four slice contract lines print.
set -uo pipefail
cd "$(dirname "$0")"

# pkg guard: a fresh clone has no WASM build; build it once.
if [ ! -f core/pkg/valoric_core.js ]; then
  wasm-pack build core --target nodejs --out-dir pkg || exit 1
fi

echo "--- leg A: node (fold, project, refuse) ---"
node --experimental-strip-types --test ts/test-haxe-slice.ts || exit 1

echo "--- leg B: haxe face (shared document, --interp) ---"
mkdir -p scratch/gate
# The pin's packages are rooted at the pin root (`kernel.ir.*`, `ui.*`,
# `ds.*`) — the pin's own gate compiles with the root as the classpath.
haxe --resource sibling/valoric/ds/tokens.json@tokens \
     --resource sibling/valoric/kernel/tests/golden/counter.json@counter \
     --resource sibling/valoric/kernel/corpus/clock.json@clock \
     --resource sibling/valoric/kernel/corpus/menu.json@menu \
     --resource scratch/gate/counter-app.json@shared \
     -cp sibling/valoric -cp tests/haxe \
     --main ProveSlice --interp > scratch/gate/prove-slice.out || exit 1

# the golden frame sections must not drift from the pin's own instrument
sed '/^--- slice edits ---$/,$d' scratch/gate/prove-slice.out \
  | diff -q - sibling/valoric/ui/tests/golden/frame.txt || exit 1

# the four contract lines: one typed edit lands, one invalid edit never does
grep -q '^press inc: ok value=1$' scratch/gate/prove-slice.out \
  || { echo "contract line missing: press inc"; exit 1; }
grep -q '^step incr: versions=1$' scratch/gate/prove-slice.out \
  || { echo "contract line missing: step incr"; exit 1; }
grep -q '^press cnt: refused root.kids\[0\]: "cnt" is a text node; only buttons press$' scratch/gate/prove-slice.out \
  || { echo "contract line missing: press cnt refused"; exit 1; }
grep -q '^versions after refusal: 0$' scratch/gate/prove-slice.out \
  || { echo "contract line missing: versions after refusal"; exit 1; }

echo "OK: face opens the shared document; one edit lands; invalid edits refuse before append"
