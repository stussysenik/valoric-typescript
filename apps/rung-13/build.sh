#!/usr/bin/env bash
# apps/rung-13/build.sh — the venue-13 build: emit the intent metadata and
# the host page from the venue fixture document, bundle the host with esbuild,
# and lay the wasm next to the bundle. A real OS intent invocation and the
# visual verdict stay NOT PROVEN (user gates).
set -euo pipefail
cd "$(dirname "$0")"

node --experimental-strip-types emit.ts

"$PWD/../../node_modules/esbuild/bin/esbuild" \
  --bundle main.tsx \
  --outfile=dist/app.js \
  --loader:.tsx=tsx \
  --loader:.jsx=jsx \
  --jsx=automatic \
  --format=esm \
  --platform=browser

cp ../../core/pkg-web/valoric_core_bg.wasm dist/valoric_core_bg.wasm

echo "built dist/ (app.js, index.html, data.json, intents.json, valoric_core_bg.wasm)"
