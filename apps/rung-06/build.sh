#!/usr/bin/env bash
# apps/rung-06/build.sh — the rung-06 build: emit the three target trees
# (react + svelte + vue) from the one folded document, bundle the react host
# with esbuild, and lay the wasm next to the bundle so a browser leg can
# fetch it. The svelte and vue trees ship as emitted source beside the host
# pages; their mount verdicts stay the user's (Face Law — no self-certified
# visual gate).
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
cp svelte-host.html dist/svelte-host.html
cp vue-host.html dist/vue-host.html
cp -R emitted dist/emitted
echo "built dist/ (app.js, index.html, svelte-host.html, vue-host.html, emitted/, valoric_core_bg.wasm)"
