#!/usr/bin/env bash
# apps/rung-10/build.sh — builds the rung's served artifact from the
# artifact's own bytes: pack the demo document (with its emitted files as
# assets), unpack it, and write the host page + emitted files into dist/.
# Nothing here regenerates the document from the emitted files — the log is
# the memory (spec §4: no second model). Deterministic under node.
set -euo pipefail
cd "$(dirname "$0")"

node --experimental-strip-types build-dist.ts
echo "rung-10: dist/ built from the unpacked artifact alone"
