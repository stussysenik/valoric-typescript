#!/usr/bin/env bash
# GS-5: journal one showcase generation and print the verdict line + review
# packet path. Exits 0 even when the verdict is `pending` — the gate is
# mechanical; the verdict is user-owned (Face Law §9). The lessons delta
# (tasks/lessons.mjs) flags a record if it stays pending > 1 session.
#
# Opt-in verdict (user-owned): SHOWCASE_VERDICT=accepted|refused|pending.
# Deterministic timestamp (corpus rule — clock is the caller's input):
# SHOWCASE_TIMESTAMP=<ms epoch>.
set -euo pipefail
cd "$(dirname "$0")/../.."
export VALORIC_MOCK=1
SHOWCASE_TIMESTAMP="${SHOWCASE_TIMESTAMP:-1786215120000}" \
SHOWCASE_VERDICT="${SHOWCASE_VERDICT:-pending}" \
  node --experimental-strip-types ts/showcase/verify-emit.ts
