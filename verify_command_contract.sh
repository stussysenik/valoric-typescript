#!/usr/bin/env bash
# verify_command_contract.sh — the haxe-unification 1.4 gate. One command
# registry across native and web seams: the face leg prints the pin's pure
# Shell.table(BNone) (the registry rows, the ⌘K doorway, the stable paths
# the document names, the relationship edges) headless under --interp; the
# web leg prints the same three sections from commands.json and the same
# folded document; the gate cuts both and diffs them byte-identical. Named
# refusals: the face refuses an off-table command where the registry decides
# and no version exists to append; the web refuses unknown commands and
# unknown paths by name before dispatch.
set -uo pipefail
cd "$(dirname "$0")"

# pkg guard: a fresh clone has no WASM build; build it once.
if [ ! -f core/pkg/valoric_core.js ]; then
  wasm-pack build core --target nodejs --out-dir pkg || exit 1
fi

echo "--- leg A: node (registry mirror, locator, refusals) ---"
node --experimental-strip-types --test ts/test-command-contract.ts || exit 1

echo "--- leg B: haxe face (one registry, --interp) ---"
mkdir -p scratch/gate
haxe --resource sibling/valoric/ds/tokens.json@tokens \
     --resource sibling/valoric/kernel/tests/golden/counter.json@counter \
     --resource sibling/valoric/kernel/corpus/clock.json@clock \
     --resource sibling/valoric/kernel/corpus/menu.json@menu \
     --resource scratch/gate/counter-app.json@shared \
     -cp sibling/valoric -cp tests/haxe \
     --main ProveCommands --interp > scratch/gate/commands-face.out || exit 1

# the three data sections must not drift between the seams — registry,
# locator and edges are one contract, not three lists that can disagree
sed -n '/^--- registry ---$/,/^--- refusals ---$/p' scratch/gate/commands-face.out \
  | grep -v '^--- ' | diff -q - scratch/gate/commands-web.out \
  || { echo "seam diff: face and web contract lines disagree"; exit 1; }

# contract lines on the face: the ⌘K doorway, the named refusal, pre-append
grep -q '^doorway: Commands|k|View$' scratch/gate/commands-face.out \
  || { echo "contract line missing: doorway"; exit 1; }
grep -q '^command refused: Nonsense is not on the table$' scratch/gate/commands-face.out \
  || { echo "contract line missing: command refused"; exit 1; }
grep -q '^versions after refused command: 0$' scratch/gate/commands-face.out \
  || { echo "contract line missing: versions after refused command"; exit 1; }

echo "OK: one command registry across native and web seams; refusals named and pre-append"
