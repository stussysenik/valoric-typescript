#!/usr/bin/env bash
# apps/rung-16/build.sh — the venue-16 build gate (specs/hardware/spec.md
# §1 scenario "build before the freeze"). The freeze is a named property
# test, never a date: the suite runs first; a failure refuses the build by
# name (venue16_not_frozen) and the venue stays a spec. There is no served
# face for venue 16 until the freeze passes — the first artifact is the
# device emission (task 16.2), and it must wait for this gate.
set -euo pipefail
cd "$(dirname "$0")"

if node --experimental-strip-types test-freeze.ts > /dev/null 2>&1; then
  echo "venue 16: the freeze suite passes — the build gate is open"
  exit 0
fi

echo "venue 16: NOT FROZEN — build refused by name: venue16_not_frozen (the venue stays a spec)"
exit 1
