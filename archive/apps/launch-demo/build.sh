#!/usr/bin/env bash
# apps/launch-demo/build.sh — the launch checkpoint demo build: bundle the
# shell with esbuild and lay the wasm next to the bundle so the browser leg
# can fetch it. The checkpoint runs at runtime in the browser; there is no
# build-time emit step.
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p dist
node --experimental-strip-types build.ts

cp ../../core/pkg-web/valoric_core_bg.wasm dist/valoric_core_bg.wasm
cp index.html dist/index.html
echo "built dist/ (app.js, index.html, valoric_core_bg.wasm)"
