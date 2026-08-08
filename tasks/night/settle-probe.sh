#!/usr/bin/env bash
# settle-probe.sh — one-shot dynamic tree-settlement probe for the night rig.
# Snapshot the tracked-dirty set (porcelain + mtimes), wait a window, re-snapshot.
# The verdict is data, not LLM context: the launcher runs this pre-flight so a
# night phase never spends tokens re-deriving what bash can show in seconds.
#
# Usage:  settle-probe.sh [window_seconds]   (default 20)
# Exit 0: SETTLED  — N tracked dirty paths, unchanged over the window
# Exit 2: LIVE_WRITER — the dirty set or a file mtime moved during the window
# Exit 3: CLEAN    — no tracked dirt at all (Phase 0 trivially done)
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

W="${1:-20}"

dirt() { git status --porcelain --untracked-files=no | sort; }

snap_mtimes() {
  local out=""
  while IFS= read -r line; do
    local f="${line:3}"
    [ -f "$f" ] && out="$out $f:$(stat -f %m "$f" 2>/dev/null)"
  done < <(dirt)
  echo "${out# }"
}

A="$(dirt)"
if [ -z "$A" ]; then
  echo "CLEAN: no tracked dirt"
  exit 3
fi

M0="$(snap_mtimes)"
sleep "$W"
A2="$(dirt)"
M1="$(snap_mtimes)"

if [ "$A" != "$A2" ] || [ "$M0" != "$M1" ]; then
  echo "LIVE_WRITER: tracked-dirty set or mtimes changed during ${W}s window"
  diff <(echo "$A") <(echo "$A2") | head -10 || true
  exit 2
fi

echo "SETTLED: $(wc -l <<<"$A" | tr -d ' ') tracked dirty paths, unchanged for ${W}s"
exit 0
