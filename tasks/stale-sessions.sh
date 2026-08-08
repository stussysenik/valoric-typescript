#!/usr/bin/env bash
# stale-sessions.sh — the stale-agent guard (DEV-OPS §1).
#
# Finds opencode sessions running against THIS repo that have outlived their
# budget: elapsed minutes >= STALE_MIN (default 180 = 3h), excluding the
# session chain that invoked this script (the caller's ancestors, so an
# interactive agent can run the guard without killing itself).
#
# The 2026-08-08 incident: 23 opencode sessions from one 23:12 dispatch were
# still alive 18.5h later at 2-6% CPU — hung, holding the tree, burning the
# machine. This guard is the mechanical answer: sessions must exit when their
# slice closes; anything this old that did not exit is a stale session, and
# an unattended runner (night.sh) sweeps it.
#
# Usage:
#   tasks/stale-sessions.sh                  report only, exit 1 if any found
#   tasks/stale-sessions.sh --kill           TERM, escalate KILL after 5s
#   tasks/stale-sessions.sh --age-min 60     threshold override (minutes)
#   tasks/stale-sessions.sh --max-kill N     cap the number killed (default 64)
#
# Never matches: the calling session's own process chain, non-opencode
# processes, and sessions younger than the threshold.

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KILL=0
STALE_MIN=180
MAX_KILL=64

while [ $# -gt 0 ]; do
  case "$1" in
    --kill) KILL=1 ;;
    --age-min) STALE_MIN="${2:?}"; shift ;;
    --max-kill) MAX_KILL="${2:?}"; shift ;;
    *) echo "unknown flag: $1" >&2; exit 2 ;;
  esac
  shift
done

# The caller's ancestry — never touched.
ancestors() {
  local pid="$$" chain=()
  while [ "$pid" -gt 1 ]; do
    chain+=("$pid")
    pid="$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ')"
    [ -n "$pid" ] || break
  done
  printf '%s\n' "${chain[@]}"
}

ancestor_set="$(ancestors | sort -u)"

# All opencode processes pointed at this repo.
procs=()
while IFS= read -r line; do
  [ -n "$line" ] && procs+=("$line")
done < <(pgrep -f "opencode ${ROOT}" 2>/dev/null || true)

stale=()
for pid in "${procs[@]:-}"; do
  [ -z "$pid" ] && continue
  if echo "$ancestor_set" | grep -qx "$pid"; then
    continue
  fi
  etime="$(ps -o etime= -p "$pid" 2>/dev/null | tr -d ' ')"
  [ -z "$etime" ] && continue
  # Parse elapsed: M:SS, H:MM:SS, or D-HH:MM:SS
  mins=0
  if [[ "$etime" =~ ^([0-9]+)-([0-9]+):([0-9]+):([0-9]+)$ ]]; then
    mins=$(( ${BASH_REMATCH[1]} * 1440 + ${BASH_REMATCH[2]} * 60 + ${BASH_REMATCH[3]} ))
  elif [[ "$etime" =~ ^([0-9]+):([0-9]+):([0-9]+)$ ]]; then
    mins=$(( ${BASH_REMATCH[1]} * 60 + ${BASH_REMATCH[2]} ))
  elif [[ "$etime" =~ ^([0-9]+):([0-9]+)$ ]]; then
    mins=${BASH_REMATCH[1]}
  else
    continue
  fi
  if [ "$mins" -ge "$STALE_MIN" ]; then
    stale+=("$pid")
  fi
done

if [ "${#stale[@]}" -eq 0 ]; then
  echo "stale-sessions: none (threshold ${STALE_MIN}m, repo ${ROOT})"
  exit 0
fi

echo "stale-sessions: ${#stale[@]} opencode session(s) >= ${STALE_MIN}m on ${ROOT}:"
for pid in "${stale[@]}"; do
  ps -o pid=,etime=,%cpu=,command= -p "$pid" 2>/dev/null
done

if [ "$KILL" -eq 0 ]; then
  echo "stale-sessions: report only — re-run with --kill to terminate"
  exit 1
fi

killed=0
for pid in "${stale[@]}"; do
  [ "$killed" -ge "$MAX_KILL" ] && break
  ps -o pid= -p "$pid" >/dev/null 2>&1 || continue
  echo "stale-sessions: TERM ${pid}"
  kill -TERM "$pid" 2>/dev/null
  killed=$((killed + 1))
done

sleep 5
for pid in "${stale[@]}"; do
  ps -o pid= -p "$pid" >/dev/null 2>&1 || continue
  echo "stale-sessions: KILL ${pid} (resisted TERM)"
  kill -KILL "$pid" 2>/dev/null
done

echo "stale-sessions: swept ${killed} session(s); killed sessions resume from their checkpoints"
exit 0
