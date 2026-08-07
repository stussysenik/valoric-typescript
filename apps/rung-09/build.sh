#!/usr/bin/env bash
# apps/rung-09/build.sh — the rung-09 build: bundle the host page with
# esbuild and lay the wasm next to the bundle so the served face can fold.
# The solve itself is pure TS (no wasm); the fold needs the core.
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p dist
"$PWD/../../node_modules/esbuild/bin/esbuild" \
  --bundle main.tsx \
  --outfile=dist/app.js \
  --loader:.tsx=tsx \
  --loader:.jsx=jsx \
  --jsx=automatic \
  --format=esm \
  --platform=browser

cp ../../core/pkg-web/valoric_core_bg.wasm dist/valoric_core_bg.wasm
cp index.html dist/index.html
echo "built dist/ (app.js, index.html, valoric_core_bg.wasm)"
