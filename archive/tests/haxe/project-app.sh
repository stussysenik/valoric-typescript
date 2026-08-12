#!/usr/bin/env bash
# IR-5 gate: per-application Haxe projection via the canonical Emit walk.
# Builds a fixture App (a stack root carrying a text title and a button that
# binds a counter cell), runs `projectApp`, and confirms the Haxe face parses
# it and the canvas renders >=1 box — i.e. Emit.project yields at least one
# Unit whose body is non-empty. The face verdict (the rendered Haxe surface)
# is NOT self-certified here; this gate proves projection, not taste.
set -uo pipefail
cd "$(dirname "$0")/../../"

echo "--- IR-5: project a fixture App through the canonical Haxe Emit ---"
node --experimental-strip-types ts/test-project-app.ts || exit 1
echo "OK: Haxe face parsed the App and the canvas rendered >=1 box"
