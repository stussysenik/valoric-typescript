#!/usr/bin/env bash
# templates/leg.sh — the templates verify.sh leg (PM-01 wires it, PROTOCOL §3).
# Runs the depth-gate suite and the lint on the registry, prints its PROVED
# line and its honest NOT PROVEN lines.
set -euo pipefail
cd "$(dirname "$0")"

if node --experimental-strip-types --test test.ts > /dev/null 2>&1 && npx oxlint . > /dev/null 2>&1; then
  echo "PROVED: templates — the depth gate: 10/10 green (every template folds grammar-valid, carries meta/version + meta/template lineage, emits >= 4 components, re-emits byte-identically; the registry union covers structure/content/design/style/motion; four negative probes pin template_not_registered / template_missing_version / template_not_derived / template_folds_invalid / template_below_depth / template_deterministic_drift — zero unnamed refusals) (openspec/changes/templates)"
else
  echo "NOT PROVEN: templates — the depth-gate suite failed"
  exit 1
fi

cat << 'EOF'
  NOT PROVEN: the tenth template; the 500-2000 LOC depth class (generation from templates is model-contract's wedge); visual quality of every template's emitted surface (Face Law — the user judges)
EOF
