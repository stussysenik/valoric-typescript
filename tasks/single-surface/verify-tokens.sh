#!/usr/bin/env bash
# verify-tokens.sh — single-surface 1.2 token leak sweep
# Confirms no host hardcodes a color, size, spacing, or radius outside
# ds/tokens.json + ds/valoric.css. Exits 0 if clean.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)/../valoric"
HOSTS=(
  "$ROOT/mac/Host.m"
  "$ROOT/ios/HostViewController.m"
  "$ROOT/ios/AppDelegate.m"
  "$ROOT/ui/index.html"
)

LEAKS=0

echo "=== Token leak sweep: hosts ==="

for host in "${HOSTS[@]}"; do
  if [ ! -f "$host" ]; then
    echo "  SKIP (not present): $host"
    continue
  fi
  name="$(basename "$host")"

  # Hex color literals (#RGB, #RRGGBB, #RRGGBBAA)
  hits="$(grep -nE "#[0-9a-fA-F]{3,8}\b" "$host" 2>/dev/null || true)"
  if [ -n "$hits" ]; then
    echo "  LEAK (hex color) in $name:"
    echo "$hits" | sed 's/^/    /'
    LEAKS=$((LEAKS + 1))
  fi

  # RGB/A float literals (colorWithRed:0.x green:0.x blue:0.x)
  hits="$(grep -nE "colorWithRed:[0-9.]+ *green:[0-9.]+ *blue:[0-9.]+" "$host" 2>/dev/null || true)"
  if [ -n "$hits" ]; then
    echo "  LEAK (RGB float) in $name:"
    echo "$hits" | sed 's/^/    /'
    LEAKS=$((LEAKS + 1))
  fi

  # px literals NOT wrapped in var() — index.html uses var(--...) for all tokens
  hits="$(grep -nE "[0-9]+px" "$host" 2>/dev/null | grep -vE "var\(--" || true)"
  if [ -n "$hits" ]; then
    echo "  LEAK (px literal) in $name:"
    echo "$hits" | sed 's/^/    /'
    LEAKS=$((LEAKS + 1))
  fi

  # em/rem font-size literals outside var()
  hits="$(grep -nE "font-size:[0-9.]+" "$host" 2>/dev/null | grep -vE "var\(--" || true)"
  if [ -n "$hits" ]; then
    echo "  LEAK (font-size) in $name:"
    echo "$hits" | sed 's/^/    /'
    LEAKS=$((LEAKS + 1))
  fi
done

echo
if [ "$LEAKS" -eq 0 ]; then
  echo "VERIFY 1.2: PASS — no token leaks in hosts"
  exit 0
else
  echo "VERIFY 1.2: FAIL — $LEAKS leak class(es) found"
  exit 1
fi
