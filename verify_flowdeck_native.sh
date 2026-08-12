#!/usr/bin/env bash
set -u

config=$(flowdeck config get --json 2>&1) || {
  printf 'native_target_missing: FlowDeck config is unavailable\n'
  printf 'NOT PROVEN: target, scheme, window captures, runtime logs, native build, and native parity\n'
  exit 1
}

context=$(flowdeck context --json 2>&1) || {
  printf 'native_target_missing: FlowDeck found no configured Xcode target\n'
  printf '%s\n' "$config"
  printf 'NOT PROVEN: target, scheme, window captures, runtime logs, native build, and native parity\n'
  exit 1
}

printf 'FlowDeck config: %s\n' "$config"
printf 'FlowDeck context: %s\n' "$context"
printf 'NOT PROVEN: build, test, run, UI capture, runtime logs, and native/web parity\n'
