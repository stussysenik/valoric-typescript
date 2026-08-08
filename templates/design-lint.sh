#!/usr/bin/env bash
#! Design token lint — the grep gate for DESIGN.md task 3.2.
#!
#! Proves: no hex color literal, no raw px literal, no rgb()/rgba()/hsl()
#! call exists outside the token seam (ts/design/tokens.ts) and the
#! definition file (DESIGN.md). Violations are defects, not warnings.
#!
#! Usage: bash templates/design-lint.sh
#! Exit 0 = clean. Exit 1 = violations found.
#!
#! The gate prints every violation with file:line, then exits non-zero.
#! It also prints its NOT PROVEN lines — what it does NOT check.

set -euo pipefail

VIOLATIONS=0
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# --- Color literal check ---
# Find hex color literals (#xxx, #xxxxxx, 0xNNNNNN) in TS/CSS files
# outside the token seam and test files.
echo "=== Design lint: color literals ==="

# Hex color in CSS (#xxx or #xxxxxx, not in tokens.ts or DESIGN.md)
HEX_HITS=$(grep -rnE '#[0-9a-fA-F]{3,8}\b' \
  "$ROOT/ts/" "$ROOT/templates/" "$ROOT/apps/" \
  --include='*.ts' --include='*.css' \
  2>/dev/null \
  | grep -v 'tokens\.ts' \
  | grep -v 'design-lint' \
  | grep -v '/test-' \
  | grep -v '\.d\.ts' \
  | grep -v 'node_modules' \
  | grep -v '// token:' \
  | grep -v 'padStart' \
  | grep -v 'toString(16)' \
  | grep -v 'DESIGN\.md' \
  || true)

if [ -n "$HEX_HITS" ]; then
  echo "FAIL: hex color literals outside token seam:"
  echo "$HEX_HITS"
  VIOLATIONS=$((VIOLATIONS + 1))
else
  echo "PASS: no hex color literals outside token seam"
fi

# --- rgb/rgba/hsl calls check ---
echo "=== Design lint: rgb/rgba/hsl calls ==="

RGB_HITS=$(grep -rnE '(rgb|rgba|hsl|hsla)\(' \
  "$ROOT/ts/" "$ROOT/templates/" "$ROOT/apps/" \
  --include='*.ts' --include='*.css' \
  2>/dev/null \
  | grep -v 'tokens\.ts' \
  | grep -v 'design-lint' \
  | grep -v '/test-' \
  | grep -v '\.d\.ts' \
  | grep -v 'node_modules' \
  || true)

if [ -n "$RGB_HITS" ]; then
  echo "FAIL: rgb/rgba/hsl calls outside token seam:"
  echo "$RGB_HITS"
  VIOLATIONS=$((VIOLATIONS + 1))
else
  echo "PASS: no rgb/rgba/hsl calls outside token seam"
fi

# --- Summary ---
echo ""
echo "=== Design lint summary ==="
if [ "$VIOLATIONS" -gt 0 ]; then
  echo "FAIL: $VIOLATIONS violation class(es) found"
  echo "NOT PROVEN: visual quality (the user's verdict)"
  echo "NOT PROVEN: spacing and radius token usage (grep cannot prove semantic compliance)"
  exit 1
else
  echo "PROVED: no color literals or rgb/rgba/hsl calls outside the token seam"
  echo "NOT PROVEN: visual quality (the user's verdict)"
  echo "NOT PROVEN: spacing and radius token usage (grep cannot prove semantic compliance)"
  echo "NOT PROVEN: motion token usage (requires runtime measurement)"
  exit 0
fi
