#!/usr/bin/env bash
# Long-horizon launcher: fresh 150k-bounded contexts, durable handoffs, auto-resume.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

export NIGHT_AGENT="${LONG_HORIZON_AGENT:-long-horizon}"
export NIGHT_MODEL="${LONG_HORIZON_MODEL:-opencode-go/gpt-5.6-luna}"
export NIGHT_BUDGET_USD="${LONG_HORIZON_BUDGET_USD:-${NIGHT_BUDGET_USD:-5.00}}"
export NIGHT_MAX_ITER="${LONG_HORIZON_MAX_ITER:-${NIGHT_MAX_ITER:-32}}"
export NIGHT_MAX_PHASE_MIN="${LONG_HORIZON_MAX_PHASE_MIN:-${NIGHT_MAX_PHASE_MIN:-90}}"

exec ./night.sh "$@"
