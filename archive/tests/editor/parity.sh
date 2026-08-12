#!/usr/bin/env bash
# CE-6 gate: editor↔canvas parity. Open the same project in both verbs, edit in
# either, and the other reflects it live — same fold, SR-1 (spec/code-editor
# CE-6). The editor commits a parsed App through the bridge (diffApps →
# journalOp), which expands to the same mark_open/set/mark_close events a canvas
# Gesture appends; both paths land on one LogEngine and fold to one state.
#
# Proves, headlessly (parity is a property of the shared document seam, not the
# face — no browser):
#   (a) editor → canvas: an editor structural edit commits onto the shared log;
#       folding it (what the canvas reads every frame) reflects the added node;
#   (b) canvas → editor: a gesture move appends onto the shared log; an editor
#       seeded from the folded document re-prints the moved position;
#   (c) SR-1: an editor edit and a gesture on ONE log fold to one consistent
#       document — two verbs, one fold — and only the three gesture event kinds
#       ever reach the shared seam;
#   (d) the canvas fold is a pure function of the log: a gesture move and the
#       equivalent bridge-emitted field set fold to the same position.
set -euo pipefail

cd "$(dirname "$0")/../.."

fail() { echo "  FAIL: $1" >&2; exit 1; }

if node --experimental-strip-types --test tests/editor/parity.test.ts; then
  echo "  OK: editor↔canvas parity (4/4) — editor→canvas, canvas→editor, one fold (SR-1), pure fold"
else
  fail "editor↔canvas parity test failed"
fi

echo "CE-6 OK — editor and canvas are two verbs on one document (same fold, SR-1)"
