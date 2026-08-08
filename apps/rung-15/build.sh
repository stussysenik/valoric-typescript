#!/usr/bin/env bash
# apps/rung-15/build.sh — the venue-15 build: render the storefront site from
# the folded document, pack it through the rung-10 seam into dist/venue15.vpk1,
# bundle the workbench host with esbuild, and lay the wasm next to the
# bundle. The WebGPU rendering verdict and the visual verdict stay NOT
# PROVEN (user gates).
set -euo pipefail
cd "$(dirname "$0")"

node --experimental-strip-types emit-build.ts

"$PWD/../../node_modules/esbuild/bin/esbuild" \
  --bundle main.tsx \
  --outfile=dist/app.js \
  --loader:.tsx=tsx \
  --loader:.jsx=jsx \
  --jsx=automatic \
  --format=esm \
  --platform=browser

cp ../../core/pkg-web/valoric_core_bg.wasm dist/valoric_core_bg.wasm

echo "built dist/ (index.html, app.js, data.json, venue15.vpk1, valoric_core_bg.wasm)"
