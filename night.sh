#!/usr/bin/env bash
# night.sh — unattended overnight karpathy loop for opencode + deepseek-v4-flash.
# One phase per fresh session (context reset = cost control); T38 gate-green
# commits; hard cost/time budget; crash-resume via session id.
#
# Usage:  ./night.sh
# Knobs:  NIGHT_MODEL        model id              (default opencode-go/deepseek-v4-flash)
#         NIGHT_BUDGET_USD   hard cost cap         (default 2.00)
#         NIGHT_MAX_ITER     phase cap             (default 8)
#         NIGHT_STOP_AT      stop time HH:MM       (default 07:00; 00:00 = off)
#         NIGHT_MAX_PHASE_MIN per-phase wall cap   (default 45)
#
# Evidence: tasks/night/state.json (cumulative cost/tokens/session), raw JSON
# per phase under tasks/night/, journal in $RUN_ID.log, handoff per phase in
# tasks/night/handoff.md. Stop reasons: time-cap | cost-cap | refused |
# stalled | unsettled-tree | iter-cap.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

MODEL="${NIGHT_MODEL:-opencode-go/deepseek-v4-flash}"
BUDGET="${NIGHT_BUDGET_USD:-2.00}"
MAX_ITER="${NIGHT_MAX_ITER:-8}"
STOP_AT="${NIGHT_STOP_AT:-07:00}"
MAX_PHASE_MIN="${NIGHT_MAX_PHASE_MIN:-45}"
RUN_DIR="tasks/night"

command -v opencode >/dev/null || { echo "night: opencode not found" >&2; exit 1; }
mkdir -p "$RUN_DIR"

# Optional launchd auto-start: ./night.sh install [HH:MM] | uninstall
install_daemon() {
  local start="${1:-23:00}" hour="${1%%:*}" minute="${1##*:}"
  local plist="$HOME/Library/LaunchAgents/com.valoric.night.plist"
  mkdir -p "$HOME/Library/LaunchAgents"
  cat > "$plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.valoric.night</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>-lc</string>
    <string>cd "$ROOT" \&\& ./night.sh</string>
  </array>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key><integer>${hour##0}</integer>
    <key>Minute</key><integer>${minute##0}</integer>
  </dict>
  <key>StandardOutPath</key><string>$RUN_DIR/launchd.out.log</string>
  <key>StandardErrorPath</key><string>$RUN_DIR/launchd.err.log</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>NIGHT_MODEL</key><string>$MODEL</string>
    <key>NIGHT_BUDGET_USD</key><string>$BUDGET</string>
    <key>NIGHT_STOP_AT</key><string>$STOP_AT</string>
  </dict>
  <key>RunAtLoad</key><false/>
</dict>
</plist>
EOF
  launchctl unload "$plist" 2>/dev/null || true
  launchctl load -w "$plist"
  echo "night: launchd job installed — com.valoric.night daily at ${start} (budget \$${BUDGET}, stops ${STOP_AT})"
  echo "night: plist: ${plist}  |  remove with: ./night.sh uninstall"
}

uninstall_daemon() {
  local plist="$HOME/Library/LaunchAgents/com.valoric.night.plist"
  launchctl unload "$plist" 2>/dev/null || true
  rm -f "$plist"
  echo "night: launchd job removed"
}

case "${1:-}" in
  install)   install_daemon "${2:-23:00}"; exit 0 ;;
  uninstall) uninstall_daemon; exit 0 ;;
esac

LOCK="$RUN_DIR/.lock"
if [ -f "$LOCK" ]; then
  echo "night: another run is active ($LOCK)" >&2; exit 1
fi
touch "$LOCK"
trap 'rm -f "$LOCK"' EXIT

# Stale-agent sweep (DEV-OPS §1): hung sessions from earlier dispatches must
# not hold the tree or the machine through the night. Report-only unless
# NIGHT_STALE_KILL=1 — the sweep refuses to touch this night run's own chain.
STALE_MIN="${NIGHT_STALE_MIN:-240}"
if [ "${NIGHT_STALE_KILL:-0}" = "1" ]; then
  bash tasks/stale-sessions.sh --kill --age-min "$STALE_MIN" || true
else
  bash tasks/stale-sessions.sh --age-min "$STALE_MIN" || echo "night: stale sessions present — set NIGHT_STALE_KILL=1 to sweep"
fi

RUN_ID="run-$(date +%Y%m%d-%H%M)"
JOURNAL="$RUN_DIR/$RUN_ID.log"
STATE="$RUN_DIR/state.json"
: > "$JOURNAL"

# The newest mtime across all tracked files — the phase-start anchor a night
# phase must not see move (two refusals, 02:5x + 03:1x: the 20s probe window
# is too narrow for a writer firing every few minutes).
tracked_max_mtime() {
  git ls-files -z | xargs -0 -n 200 stat -f %m 2>/dev/null | sort -rn | head -1
}

if [ ! -f "$STATE" ]; then
  printf '{"cost_usd":0,"input_tokens":0,"iterations":0,"last_session":null,"last_marker":null,"last_reason":null,"stopped":null}\n' > "$STATE"
fi

START_EPOCH=$(date +%s)

time_cap_reached() {
  [ "$STOP_AT" = "00:00" ] && { echo 0; return; }
  python3 - "$START_EPOCH" "$STOP_AT" <<'PY'
import sys, time, datetime
start, stop = int(sys.argv[1]), sys.argv[2]
sh, sm = map(int, stop.split(":"))
today = datetime.date.fromtimestamp(start)
stop_dt = datetime.datetime(today.year, today.month, today.day, sh, sm)
if start >= stop_dt.timestamp():
    stop_dt += datetime.timedelta(days=1)
print(1 if time.time() >= stop_dt.timestamp() else 0)
PY
}

brief() {
  local dirt_head last_commit anchor
  dirt_head="$(git status --porcelain --untracked-files=no | wc -l | tr -d ' ')"
  last_commit="$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"
  anchor="$(tracked_max_mtime)"
  cat <<EOF
Night loop phase $i of ${MAX_ITER} (model ${MODEL}). Previous marker: ${PREV_MARKER:-none}${PREV_REASON:+ — ${PREV_REASON}}.
Git state now: HEAD ${last_commit}, ${dirt_head} tracked-dirty paths. Pre-flight settle probe said: ${PROBE_OUT:-not run}.
Phase-start anchor: newest tracked-file mtime is ${anchor} (epoch seconds). After loading state, take ONE stat sample of tracked files; if any mtime is newer than ${anchor}, refuse with NIGHT_REFUSED: live-writer (mtime newer than phase start) — the 20s probe window alone is too narrow (two refusals, 02:5x + 03:1x).
Run your phase protocol as defined in your agent instructions: load the rules and state, pick ONE work order, settle or execute, gate it, record, and end with your marker line.
EOF
}

accumulate() {
  python3 - "$1" "$STATE" <<'PY'
import json, sys, time
raw, statef = sys.argv[1], sys.argv[2]
cost = 0.0; inp = 0; sid = None; last_text = ""
with open(raw, encoding="utf-8", errors="replace") as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        try:
            e = json.loads(line)
        except Exception:
            continue
        t = e.get("type", "")
        p = e.get("part") or {}
        if t == "step_start" and not sid:
            sid = e.get("sessionID")
        if t == "step_finish":
            tk = p.get("tokens") or {}
            cost += float(p.get("cost") or 0.0)
            inp += int(tk.get("input") or 0)
        if t == "text" and p.get("type") == "text" and p.get("text"):
            last_text = p["text"].strip()
marker = ""
reason = ""
for m in ("NIGHT_PHASE_DONE", "NIGHT_REFUSED"):
    if m in last_text:
        marker = m
        reason = last_text.split(m, 1)[1].strip().splitlines()[0][:120]
        break
s = json.load(open(statef))
s["cost_usd"] = round(s.get("cost_usd", 0.0) + cost, 6)
s["input_tokens"] = s.get("input_tokens", 0) + inp
if sid:
    s["last_session"] = sid
if marker:
    s["last_marker"] = marker
    s["last_reason"] = reason
s["iterations"] = s.get("iterations", 0) + 1
s["last_run"] = time.strftime("%Y-%m-%d %H:%M:%S")
tmp = statef + ".tmp"
with open(tmp, "w", encoding="utf-8") as fh:
    json.dump(s, fh, indent=2)
os.replace(tmp, statef)
print(f"phase_cost={cost:.4f} total_cost={s['cost_usd']:.4f} sid={sid} marker={marker or 'none'}")
PY
}

get() { python3 -c "import json;print(json.load(open('$STATE')).get('$1',''))"; }

STOP_REASON=""
RESUME=""
PREV_MARKER=""
PREV_REASON=""
for i in $(seq 1 "$MAX_ITER"); do
  if [ "$(time_cap_reached)" = "1" ]; then
    STOP_REASON="time-cap ${STOP_AT}"
    break
  fi
  CUR="$(get cost_usd)"
  if python3 -c "import sys;sys.exit(0 if float('$CUR') >= float('$BUDGET') else 1)"; then
    STOP_REASON="cost-cap \$${BUDGET} (spent \$${CUR})"
    break
  fi

  HEAD_BEFORE="$(git rev-parse HEAD)"
  PROBE_OUT="$(bash "$RUN_DIR/settle-probe.sh" 60 2>/dev/null)"; PROBE_RC=$?
  if [ "$PROBE_RC" -eq 2 ]; then
    STOP_REASON="live-writer (pre-flight probe: ${PROBE_OUT})"
    python3 - "$STOP_REASON" "$STATE" <<'PY'
import json, sys, os
s = json.load(open(sys.argv[2]))
s["stopped"] = sys.argv[1]
s["last_reason"] = sys.argv[1]
s["last_marker"] = "NIGHT_REFUSED"
tmp = sys.argv[2] + ".tmp"
with open(tmp, "w", encoding="utf-8") as fh:
    json.dump(s, fh, indent=2)
os.replace(tmp, sys.argv[2])
PY
    echo "== night loop stopped: ${STOP_REASON} ==" | tee -a "$JOURNAL"
    exit 0
  fi
  [ "$PROBE_RC" -eq 3 ] && PROBE_OUT="CLEAN: no tracked dirt (probe)"

  RAW="$RUN_DIR/raw-$RUN_ID-$i.json"
  echo "== phase $i @ $(date '+%H:%M:%S') ==" >> "$JOURNAL"
  if [ -n "$RESUME" ]; then
    echo "   resume session ${RESUME}" >> "$JOURNAL"
  fi

  set +e
  opencode run --agent night --model "$MODEL" --format json ${RESUME:+-s "$RESUME"} "$(brief)" > "$RAW" 2>&1 &
  PID=$!
  set -e
  START_TS=$(date +%s)
  KILLED=0
  while kill -0 "$PID" 2>/dev/null; do
    sleep 15
    ELAPSED=$(( $(date +%s) - START_TS ))
    if [ "$ELAPSED" -ge $((MAX_PHASE_MIN * 60)) ]; then
      kill "$PID" 2>/dev/null || true
      sleep 3
      kill -9 "$PID" 2>/dev/null || true
      wait "$PID" 2>/dev/null || true
      KILLED=1
      break
    fi
  done
  [ "$KILLED" -eq 0 ] && wait "$PID" 2>/dev/null || true

  OUT="$(accumulate "$RAW")"
  echo "   $OUT" >> "$JOURNAL"
  PREV_MARKER="$(get last_marker)"
  PREV_REASON="$(get last_reason)"
  HEAD_AFTER="$(git rev-parse HEAD)"

  if [ "$KILLED" -eq 1 ]; then
    RESUME="${RESUME:-$(get last_session)}"
    echo "   phase wall-capped at ${MAX_PHASE_MIN}m, will resume" >> "$JOURNAL"
    continue
  fi
  RESUME=""

  TRACKED_DIRT="$(git status --porcelain | grep -v '^??' | wc -l | tr -d ' ')"
  if [ "$PREV_MARKER" = "NIGHT_PHASE_DONE" ] && [ "$TRACKED_DIRT" -ne 0 ]; then
    STOP_REASON="unsettled-tree (phase claimed done but tracked churn remains)"
    break
  fi
  if [ "$PREV_MARKER" = "NIGHT_REFUSED" ]; then
    STOP_REASON="refused (${PREV_REASON:-no reason given})"
    break
  fi
  if [ "$HEAD_BEFORE" = "$HEAD_AFTER" ] && [ "$PREV_MARKER" != "NIGHT_PHASE_DONE" ]; then
    HANDOFF_MTIME="$(stat -f %m "$RUN_DIR/handoff.md" 2>/dev/null || echo 0)"
    if [ "$HANDOFF_MTIME" -ge "$START_TS" ]; then
      echo "   phase died without a marker but wrote a fresh handoff (context-cap death) — auto-resuming with a fresh session" >> "$JOURNAL"
      python3 - "$STATE" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
s["last_marker"] = "NIGHT_PHASE_DONE"
s["last_reason"] = "context-cap: handoff written, fresh session resumes"
json.dump(s, open(sys.argv[1], "w"), indent=2)
PY
      continue
    fi
    STOP_REASON="stalled (no commit, no marker, no fresh handoff)"
    break
  fi
done

if [ -z "$STOP_REASON" ]; then
  STOP_REASON="iter-cap ${MAX_ITER}"
fi
python3 - "$STOP_REASON" "$STATE" <<'PY'
import json, sys, os
s = json.load(open(sys.argv[2]))
s["stopped"] = sys.argv[1]
tmp = sys.argv[2] + ".tmp"
with open(tmp, "w", encoding="utf-8") as fh:
    json.dump(s, fh, indent=2)
os.replace(tmp, sys.argv[2])
PY

echo "== night loop stopped: ${STOP_REASON} ==" | tee -a "$JOURNAL"
python3 - "$STATE" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
print("cost ${:.4f} | input_tokens {} | phases {} | last_session {}".format(
    s["cost_usd"], s["input_tokens"], s["iterations"], s["last_session"]))
PY
echo "journal: ${JOURNAL}"
