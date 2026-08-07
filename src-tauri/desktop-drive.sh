#!/usr/bin/env bash
# src-tauri/desktop-drive.sh — lane 16 drive helper (owned path).
#
# Drives the running desktop app: waits for the app to HOLD frontmost
# (macOS 14 cooperative activation — a parallel session's terminal steals
# focus and the WKWebView drops synthetic input when its window is not key),
# opens the command palette (Cmd+K), types "insert", clicks the Insert row
# via the a11y tree, and verifies the seam file gained a box-2 gesture.
# Ground truth is ALWAYS the seam file — a click only counts when the log
# proves it.
#
# Refuses by name with zero bytes: desktop_input_unreachable when the app
# never holds frontmost. Usage: src-tauri/desktop-drive.sh <app-pid>
set -u
SEAM="$HOME/Library/Application Support/com.tauri.dev/valoric.log"
PID="${1:-}"
[ -n "$PID" ] || { echo "usage: $0 <app-pid>"; exit 2; }
BEFORE=$(wc -c < "$SEAM" 2>/dev/null || echo 0)
BOX2_BEFORE=$(grep -c '"box-2"' "$SEAM" 2>/dev/null)
echo "baseline: seam=$BEFORE bytes, box-2 lines=${BOX2_BEFORE:-0}"

TMP="$(mktemp -d)"
cat > "$TMP/activate.swift" <<'EOF'
import AppKit
let pid = pid_t(CommandLine.arguments[1])!
if let app = NSRunningApplication(processIdentifier: pid) {
    app.activate()
}
EOF
cat > "$TMP/key.swift" <<'EOF'
import CoreGraphics
let pid = pid_t(CommandLine.arguments[1])!
let src = CGEventSource(stateID: .combinedSessionState)
func key(_ kc: CGKeyCode, _ flags: CGEventFlags = []) {
    let down = CGEvent(keyboardEventSource: src, virtualKey: kc, keyDown: true)!
    let up = CGEvent(keyboardEventSource: src, virtualKey: kc, keyDown: false)!
    down.flags = flags; up.flags = flags
    down.postToPid(pid); usleep(40000); up.postToPid(pid); usleep(40000)
}
key(40, .maskCommand)
usleep(600000)
for c in Array("insert".utf8) { key(CGKeyCode(c - 0x20)) }
EOF
cat > "$TMP/drag.swift" <<'EOF'
import CoreGraphics
import Foundation
let pid = pid_t(CommandLine.arguments[1])!
let x1 = Double(CommandLine.arguments[2])!, y1 = Double(CommandLine.arguments[3])!
let x2 = Double(CommandLine.arguments[4])!, y2 = Double(CommandLine.arguments[5])!
let src = CGEventSource(stateID: .combinedSessionState)
func post(_ type: CGEventType, _ x: Double, _ y: Double) {
    let e = CGEvent(mouseEventSource: src, mouseType: type, mouseCursorPosition: CGPoint(x: x, y: y), mouseButton: .left)!
    e.postToPid(pid)
    usleep(120000)
}
post(.mouseMoved, x1, y1)
usleep(200000)
post(.leftMouseDown, x1, y1)
post(.leftMouseDragged, x1 + (x2 - x1) * 0.25, y1 + (y2 - y1) * 0.25)
post(.leftMouseDragged, x1 + (x2 - x1) * 0.5, y1 + (y2 - y1) * 0.5)
post(.leftMouseDragged, x1 + (x2 - x1) * 0.75, y1 + (y2 - y1) * 0.75)
post(.leftMouseDragged, x2, y2)
post(.leftMouseUp, x2, y2)
EOF

# 1. Wait for the app to HOLD frontmost (the resume's first gate).
HELD=0
for i in $(seq 1 20); do
  FRONT=$(osascript -e 'tell application "System Events" to get name of first application process whose frontmost is true' 2>/dev/null)
  if [ "$FRONT" = "app" ]; then
    HELD=$((HELD + 1))
    if [ "$HELD" -ge 3 ]; then echo "frontmost held for 3 checks — input window open"; break; fi
  else
    HELD=0
  fi
  swift "$TMP/activate.swift" "$PID" >/dev/null 2>&1
  sleep 2
done
if [ "$HELD" -lt 3 ]; then
  echo "DRIVE REFUSED: desktop_input_unreachable — the app never held frontmost (focus contention); zero bytes written"
  rm -rf "$TMP"
  exit 3
fi

# 2. open the palette and type the filter
swift "$TMP/key.swift" "$PID" >/dev/null 2>&1
sleep 1

# 3. find and click the Insert row via the a11y tree, retrying
CLICKED=""
for i in $(seq 1 12); do
  ROW=$(osascript <<EOF 2>/dev/null
tell application "System Events"
  tell (first process whose unix id is $PID)
    try
      set W to window 1
      set out to ""
      try
        set els to entire contents of W
        repeat with e in els
          try
            set d to description of e as text
            if d is "Insert" then
              set out to "FOUND"
              exit repeat
            end if
          end try
        end repeat
      end try
      return out
    end try
  end tell
end tell
EOF
)
  if [ "$ROW" = "FOUND" ]; then
    osascript -e "tell application \"System Events\" to click (first UI element of window 1 of (first process whose unix id is $PID) whose description is \"Insert\")" >/dev/null 2>&1
    CLICKED="yes"
    break
  fi
  sleep 2
done
echo "insert row found+clicked: ${CLICKED:-no}"

# 4. fallback: a drag across the canvas center (the create-drag gesture)
if [ -z "$CLICKED" ]; then
  swift "$TMP/drag.swift" "$PID" 1280 500 1350 545 >/dev/null 2>&1
  echo "fallback: canvas-center drag posted"
fi

sleep 4
AFTER=$(wc -c < "$SEAM" 2>/dev/null || echo 0)
BOX2_AFTER=$(grep -c '"box-2"' "$SEAM" 2>/dev/null)
echo "after: seam=$AFTER bytes, box-2 lines=${BOX2_AFTER:-0}"
rm -rf "$TMP"
if [ "${BOX2_AFTER:-0}" -gt "${BOX2_BEFORE:-0}" ]; then
  echo "DRIVE OK: box-2 gesture landed in the seam file"
  exit 0
fi
echo "DRIVE FAILED: seam unchanged (refusal desktop_input_unreachable stands)"
exit 1
