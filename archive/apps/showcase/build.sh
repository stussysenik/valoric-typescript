#!/usr/bin/env bash
# apps/showcase/build.sh — assemble the USB-ready demo at dist/usb/: the
# showcase (this app), the studio face (workspace shell, vite, relative base),
# the journey face (launch app rebuild), offline-safe pages, launchers, and
# the README. The output is self-contained: no network, no keys, no install.
set -euo pipefail
cd "$(dirname "$0")/../.."

echo "-- lab data path (node smoke)"
node --experimental-strip-types apps/showcase/smoke.ts

echo "-- showcase bundle"
node --experimental-strip-types apps/showcase/build.ts

echo "-- assemble dist/usb"
rm -rf dist/usb
mkdir -p dist/usb
cp apps/showcase/dist/app.js apps/showcase/dist/styles.css apps/showcase/dist/valoric_core_bg.wasm dist/usb/
cp apps/showcase/index.html dist/usb/index.html

echo "-- studio face (vite, relative base)"
npx vite build --base ./ --outDir dist/usb/studio >/dev/null

echo "-- journey face (launch app)"
bash apps/launch/build.sh >/dev/null
mkdir -p dist/usb/journey
cp apps/launch/dist/app.js apps/launch/dist/index.html apps/launch/dist/valoric_core_bg.wasm dist/usb/journey/

echo "-- offline hardening + back links"
node --experimental-strip-types apps/showcase/harden.mjs

echo "-- launchers + readme"
cp apps/showcase/START.command apps/showcase/START.bat apps/showcase/start.sh apps/showcase/README.txt dist/usb/
chmod +x dist/usb/START.command dist/usb/start.sh

echo "done — dist/usb/ is the USB stick. see dist/usb/README.txt"
