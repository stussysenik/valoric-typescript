#!/usr/bin/env bash
# apps/rung-05/build.sh — the rung-05 build: emit the React tree from the
# folded document, bundle the shell with esbuild, and lay the wasm next to
# the bundle so the browser leg can fetch it. data.json ships in dist/ so the
# served app's refresh act has a real provider; deleting it turns the act
# into the named offline refusal.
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
cp data.json dist/data.json
echo "built dist/ (app.js, index.html, valoric_core_bg.wasm, data.json)"
