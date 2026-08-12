#!/usr/bin/env bash
# apps/rung-07/build.sh — the rung-07 build: bundle the two-device host with
# esbuild and lay the wasm next to the bundle so a browser leg can fetch it.
# The demo runs at runtime in the browser; there is no build-time emit step.
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p dist
node --experimental-strip-types build.ts

cp ../../core/pkg-web/valoric_core_bg.wasm dist/valoric_core_bg.wasm
cp index.html dist/index.html
echo "built dist/ (app.js, index.html, valoric_core_bg.wasm)"
