#!/usr/bin/env bash
set -u

ROOT=$(cd "$(dirname "$0")" && pwd)
HAXE="$ROOT/sibling/valoric/ui/Shell.hx"
TS="$ROOT/ts/observability/haxe-command.ts"

if [ ! -f "$HAXE" ] || [ ! -f "$TS" ]; then
  printf 'native_target_missing: Haxe command boundary files are unavailable\n'
  exit 1
fi

fail=0
for command in Design Logic Motion Publish Undo Redo; do
  if grep -qF "\"$command\"" "$HAXE" && grep -qF "'$command'" "$TS"; then
    printf 'PARITY %s\n' "$command"
  else
    printf 'FAIL parity_missing %s\n' "$command"
    fail=1
  fi
done

if [ "$fail" -ne 0 ]; then exit 1; fi
printf 'Haxe command parity: 6/6 shared vocabulary entries\n'
printf 'NOT PROVEN: native dispatch, event-byte equality, folded-state equality, and visual parity\n'
