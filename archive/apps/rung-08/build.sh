#!/usr/bin/env bash
# apps/rung-08/build.sh — the rung-08 build: run the propose/accept loop
# (frozen tape, deterministic under node), emit the React tree from the
# folded document, bundle the shell with esbuild, and lay the wasm next to
# the bundle so the browser leg can fetch it.
set -euo pipefail
cd "$(dirname "$0")"

node --experimental-strip-types emit.ts

mkdir -p dist
"$PWD/../../node_modules/esbuild/bin/esbuild" \
  --bundle main.tsx \
  --outfile=dist/app.js \
  --loader:.tsx=tsx \
  --loader:.jsx=jsx \
  --jsx=automatic \
  --format=esm \
  --platform=browser \
  --external:@tauri-apps/api/core

cp ../../core/pkg-web/valoric_core_bg.wasm dist/valoric_core_bg.wasm
cp index.html dist/index.html
echo "built dist/ (app.js, index.html, valoric_core_bg.wasm)"
