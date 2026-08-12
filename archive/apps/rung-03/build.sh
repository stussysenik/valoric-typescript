#!/usr/bin/env bash
# apps/rung-03/build.sh — the rung-03 build: bundle the host shell with
# esbuild, lay the wasm next to the bundle so the browser leg can fetch it.
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p dist
rm -rf dist/assets
"$PWD/../../node_modules/esbuild/bin/esbuild" \
  --bundle main.tsx \
  --outfile=dist/app.js \
  --loader:.tsx=tsx \
  --jsx=automatic \
  --format=esm \
  --platform=browser \
  --external:@tauri-apps/api/core

cp ../../core/pkg-web/valoric_core_bg.wasm dist/valoric_core_bg.wasm
cp index.html dist/index.html
echo "built dist/ (app.js, index.html, valoric_core_bg.wasm)"
