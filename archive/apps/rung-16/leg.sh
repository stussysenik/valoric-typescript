#!/usr/bin/env bash
# apps/rung-16/leg.sh — the venue-16 verify.sh leg (PM-01 wires it,
# PROTOCOL §3). The build gate runs the freeze suite; then the leg re-runs
# the contract test and proves the refusals are named.
set -euo pipefail
cd "$(dirname "$0")"

if ! bash build.sh > /dev/null; then
  echo "NOT PROVEN: venue 16 — the freeze suite failed (venue16_not_frozen)"
  exit 1
fi

if ! node --experimental-strip-types --test test-freeze.ts > /dev/null 2>&1; then
  echo "NOT PROVEN: venue 16 — the freeze contract test failed"
  exit 1
fi

for needle in venue16_not_frozen venue16_schema_edit venue16_second_model venue16_emission_drift NOT\ BUILT; do
  if ! grep -q "$needle" REFUSALS.md; then
    echo "NOT PROVEN: venue 16 — REFUSALS.md lacks $needle"
    exit 1
  fi
done

echo "PROVED: venue 16 — the freeze suite is ONE named property test (format version at the release boundary, replay determinism incl. replay(shuffle(events)) == replay(events), and the named corpus replaying byte-identical); a build before the freeze is refused by name (venue16_not_frozen). Physical embodiment, real device corpora, and the post-freeze slices stay NOT PROVEN (user gates)"
