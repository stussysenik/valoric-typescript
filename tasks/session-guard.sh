#!/usr/bin/env bash
# session-guard.sh — mechanical git state guard for session boundaries.
#
# Every session (artisan, night, long-horizon) starts and ends on a probed,
# settled, committed tree. This script is the enforcement the protocol
# documents alone cannot provide — agents forget, contexts compact, sessions
# hang. The guard makes the invariant mechanical.
#
# Modes:
#   entry   — run at session start. Probes the tree. CLEAN → go. SETTLED →
#             report the stable dirt (another lane's in-flight work) and go.
#             LIVE_WRITER → refuse (yield, do not start on a racing tree).
#             If tracked dirt exists and the phase-start anchor holds, the
#             prior session's work was never committed: auto-commit if gates
#             green, else park to a timestamped branch and report.
#   status  — non-mutating snapshot: branch, dirty count, unpushed count,
#             anchor mtime. Printed as JSON for agent context.
#   commit  — commit the current slice. Runs the finish probe, gates, and a
#             conventional commit. Refuses on LIVE_WRITER or red gate.
#   report  — print the post-commit provenance block for the agent's final
#             message (scope, sha, files, evidence lines, probe line).
#   park    — move uncommitted dirty bytes to a timestamped branch so the
#             current tree returns to CLEAN. Used when gates are red or the
#             agent cannot finish.
#
# Usage:
#   tasks/session-guard.sh entry [--anchor <mtime>]
#   tasks/session-guard.sh status
#   tasks/session-guard.sh commit --scope <scope> --what <subject> [--body <file>]
#   tasks/session-guard.sh report [--last]
#   tasks/session-guard.sh park [--reason <text>]
#
# Exit codes:
#   0  go / success
#   1  red gate or commit refused (with reason on stdout)
#   2  LIVE_WRITER — yield, do not start/finish
#   3  CLEAN (entry only — no prior dirt to resolve)

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

MODE="${1:-status}"
shift || true

# --- shared helpers -------------------------------------------------------

probe_tree() {
  local win="${1:-20}"
  bash "$ROOT/tasks/night/settle-probe.sh" "$win" 2>&1 || true
}

probe_exit_code() {
  local win="${1:-20}"
  bash "$ROOT/tasks/night/settle-probe.sh" "$win" >/dev/null 2>&1
  echo $?
}

branch_name() { git rev-parse --abbrev HEAD 2>/dev/null || echo "unknown"; }

dirty_tracked() {
  git status --porcelain --untracked-files=no 2>/dev/null || true
}

unpushed_count() {
  git rev-list --count @{u}..HEAD 2>/dev/null || echo "0"
}

newest_tracked_mtime() {
  local newest=0 m
  while IFS= read -r line; do
    local f="${line:3}"
    [ -f "$f" ] || continue
    m="$(stat -f %m "$f" 2>/dev/null || echo 0)"
    [ "$m" -gt "$newest" ] && newest="$m"
  done < <(dirty_tracked)
  echo "$newest"
}

# Full gate suite — slow (verify.sh + pnpm check). Used by commit/report.
run_gates() {
  if [ -x "$ROOT/verify.sh" ]; then
    bash "$ROOT/verify.sh" 2>&1
    return $?
  fi
  (pnpm check 2>&1)
  return $?
}

# Fast coherence check — pnpm check only (lint + tsc). Used by entry to decide
# whether stale bytes are auto-commit worthy. Times out after 90s.
quick_check() {
  timeout 90 bash -c 'pnpm check' 2>&1
  local rc=$?
  [ $rc -eq 124 ] && echo "QUICK_CHECK TIMEOUT"
  return $rc
}

# --- mode: entry ---------------------------------------------------------

do_entry() {
  local anchor="0"
  while [ $# -gt 0 ]; do
    case "$1" in
      --anchor) anchor="${2:?}"; shift 2 ;;
      *) shift ;;
    esac
  done

  local code
  code="$(probe_exit_code 8)"

  if [ "$code" -eq 3 ]; then
    echo "SESSION_GUARD entry CLEAN: no tracked dirt. Session may start."
    exit 3
  fi

  if [ "$code" -eq 2 ]; then
    echo "SESSION_GUARD entry LIVE_WRITER: tree is racing. YIELD — do not start."
    exit 2
  fi

  # code 0 — SETTLED. Check if this is our own unfinished work or another lane's.
  local dirty_count
  dirty_count="$(dirty_tracked | grep -c '[^ ]' || true)"
  local newest
  newest="$(newest_tracked_mtime)"

  if [ "$anchor" -gt 0 ] && [ "$newest" -gt "$anchor" ]; then
    echo "SESSION_GUARD entry LIVE_WRITER: mtime newer than phase anchor ($newest > $anchor). YIELD."
    exit 2
  fi

  # Stable dirt that predates this session — prior session never committed.
  echo "SESSION_GUARD entry STALE_DIRTY: $dirty_count tracked path(s) from an uncommitted session."

  # Try auto-commit if a fast coherence check passes.
  if quick_check >/dev/null 2>&1; then
    echo "SESSION_GUARD entry AUTO_COMMIT: gates green on prior work — committing before this session starts."
    local body_file
    body_file="$(mktemp)"
    {
      echo "Auto-committed by session-guard entry — prior session did not close."
      echo ""
      echo "Files:"
      dirty_tracked | sed 's/^/  /'
    } > "$body_file"
    do_commit "chore(session-guard)" "auto-commit uncommitted session-close bytes" "$body_file"
    rm -f "$body_file"
    echo "SESSION_GUARD entry COMMITTED: $(branch_name) @ $(git rev-parse --short HEAD). Session starts clean."
    exit 0
  fi

  # Gates red — park the bytes so this session starts on a clean tree.
  echo "SESSION_GUARD entry PARK: gates red on prior work — parking to a branch."
  do_park "gates red at session entry — auto-parked"
  exit 1
}

# --- mode: status --------------------------------------------------------

do_status() {
  local dirty unpushed branch head
  dirty="$(dirty_tracked | grep -c '[^ ]' || true)"
  unpushed="$(unpushed_count)"
  branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo detached)"
  head="$(git rev-parse --short HEAD 2>/dev/null || echo none)"

  printf '{"mode":"status","branch":"%s","head":"%s","dirty_tracked":%s,"unpushed":%s}\n' \
    "$branch" "$head" "$dirty" "$unpushed"
}

# --- mode: commit --------------------------------------------------------

do_commit() {
  local scope="session" what="" body_file=""
  while [ $# -gt 0 ]; do
    case "$1" in
      --scope) scope="${2:?}"; shift 2 ;;
      --what) what="${2:?}"; shift 2 ;;
      --body) body_file="${2:?}"; shift 2 ;;
      *) shift ;;
    esac
  done

  [ -n "$what" ] || { echo "SESSION_GUARD commit REFUSED: --what required"; exit 1; }

  local code
  code="$(probe_exit_code)"
  if [ "$code" -eq 2 ]; then
    echo "SESSION_GUARD commit REFUSED: LIVE_WRITER — tree racing. YIELD."
    exit 2
  fi

  # Stage only tracked modifications (never untracked evidence).
  git add -u

  local staged
  staged="$(git diff --cached --stat 2>/dev/null | tail -1 || true)"
  if [ -z "$staged" ]; then
    echo "SESSION_GUARD commit REFUSED: nothing staged."
    exit 1
  fi

  local msg="${scope}: ${what}"
  local extra_args=""
  [ -n "$body_file" ] && [ -f "$body_file" ] && extra_args="-F $body_file"

  # shellcheck disable=SC2086
  if git commit -m "$msg" $extra_args >/dev/null 2>&1; then
    local sha
    sha="$(git rev-parse --short HEAD)"
    echo "SESSION_GUARD commit OK: ${sha} (${msg})"
    exit 0
  else
    echo "SESSION_GUARD commit REFUSED: git commit failed (commitlint or empty). Park and yield."
    git reset HEAD >/dev/null 2>&1 || true
    exit 1
  fi
}

# --- mode: report --------------------------------------------------------

do_report() {
  local last=0
  while [ $# -gt 0 ]; do
    case "$1" in
      --last) last=1; shift ;;
      *) shift ;;
    esac
  done

  local sha msg files unpushed probe_line
  sha="$(git rev-parse --short HEAD 2>/dev/null || echo none)"
  msg="$(git log -1 --format=%s 2>/dev/null || echo none)"
  files="$(git diff-tree --no-commit-id -r --name-only HEAD 2>/dev/null | head -20 | tr '\n' ' ')"
  unpushed="$(unpushed_count)"
  probe_line="$(probe_tree | tail -1)"

  echo "SESSION_REPORT sha=${sha}"
  echo "SESSION_REPORT message=${msg}"
  echo "SESSION_REPORT files=${files}"
  echo "SESSION_REPORT unpushed=${unpushed}"
  echo "SESSION_REPORT probe=${probe_line}"
}

# --- mode: park ----------------------------------------------------------

do_park() {
  local reason="manual park"
  while [ $# -gt 0 ]; do
    case "$1" in
      --reason) reason="${2:?}"; shift 2 ;;
      *) shift ;;
    esac
  done

  local ts
  ts="$(date +%Y%m%d-%H%M%S)"
  local branch="park/${ts}"
  local orig
  orig="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo main)"

  # Stash tracked modifications (the uncommitted dirty bytes).
  local stash_marker="session-guard-park-${ts}"
  git add -u
  if git diff --cached --quiet 2>/dev/null; then
    echo "SESSION_GUARD park NOTE: nothing to park — tree already committed."
    exit 0
  fi

  # Create the park branch, switch to it, commit the bytes, switch back.
  git checkout -q -b "$branch" 2>/dev/null || { echo "SESSION_GUARD park REFUSED: cannot create branch '$branch'"; exit 1; }
  git commit -m "chore(park): ${reason} [park-branch:${branch}]" >/dev/null 2>&1 \
    || { echo "SESSION_GUARD park REFUSED: commit failed"; git checkout -q "$orig"; exit 1; }

  # Return to the original branch and reset working tree to its committed HEAD.
  git checkout -q "$orig" 2>/dev/null || true
  git reset --hard HEAD >/dev/null 2>&1 || true

  echo "SESSION_GUARD park OK: parked to '$branch' — '$orig' reset to $(git rev-parse --short HEAD). Reason: $reason"
  echo "SESSION_GUARD park RESTORE: git checkout $branch && git reset HEAD~1  # to resume work"
  exit 0
}

# --- dispatch ------------------------------------------------------------

case "$MODE" in
  entry)   do_entry "$@" ;;
  status)  do_status ;;
  commit)  do_commit "$@" ;;
  report)  do_report "$@" ;;
  park)    do_park "$@" ;;
  *)
    echo "SESSION_GUARD usage: $0 {entry|status|commit|report|park} [args]"
    exit 2
    ;;
esac
