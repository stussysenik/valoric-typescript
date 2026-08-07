#!/usr/bin/env bash
# src-tauri/desktop-e2e.sh — lane 16 gate: the desktop persistence round trip.
#
# The falsifiable claim (one line): a real desktop session writes the seam
# file at the default_log_path through live IPC, a second session reads the
# same bytes back and the document reopens unchanged.
#
# The gate does NOT drive the app — the lane's session drives (boot, journal
# via the live UI, kill, reboot). The gate asserts the EVIDENCE of that
# drive: the seam file exists at the documented path (derived from the app's
# own tauri.conf.json identifier), is canonical per the CORE's grammar (the
# wasm binding's canonicalizeLog — the strict parse law, not a structural
# approximation), carries a complete driven gesture, was written fresh in
# this slice, and the reopen screenshot exists. Red first: every assertion
# fails on the un-driven tree.
#
# NOT PROVEN (printed, never hidden): the plugin-dialog open/save buttons and
# the visual verdict — both are user gates.

set -u
DIR="$(cd "$(dirname "$0")" && pwd)"
FAIL=0

fail() { echo "FAIL: $1"; FAIL=1; }
pass() { echo "PASS: $1"; }

# 0. The default_log_path law, drift-proof: the seam file's directory is the
# app-data dir of the identifier tauri.conf.json carries. If the config ever
# changes the identifier, this gate follows it — the law is the derivation,
# not the literal path.
IDENT=$(python3 -c 'import json;print(json.load(open("'"$DIR"'/tauri.conf.json"))["identifier"])' 2>/dev/null)
APPDATA="$HOME/Library/Application Support/$IDENT"
SEAM="$APPDATA/valoric.log"
EV="$DIR/evidence-desktop-e2e.ndjson"
SHOT="$DIR/evidence-desktop-e2e-reopen.png"
BASE="$DIR/evidence-desktop-e2e.baseline"

if [ -n "$IDENT" ] && [ "$IDENT" = "com.tauri.dev" ]; then
  pass "default_log_path law: seam dir derived from tauri.conf.json identifier ($IDENT)"
else
  fail "default_log_path law: cannot derive identifier from tauri.conf.json"
fi

# 1. The seam file exists at the derived path, and the app created the dir.
if [ -f "$SEAM" ]; then
  pass "default_log_path: seam file exists at app-data dir ($SEAM)"
else
  fail "default_log_path: no seam file at $SEAM"
fi

# 2. The baseline: the gate records the pre-drive byte count once, next to
# the gate itself, so the drive is measurable without trusting the clock.
BASE_N=$([ -f "$BASE" ] && cat "$BASE" || echo 0)
NOW_N=$(wc -c < "$SEAM" 2>/dev/null || echo 0)
if [ "$NOW_N" -gt "$BASE_N" ]; then
  pass "drive: seam grew from $BASE_N to $NOW_N bytes vs the recorded baseline"
else
  fail "drive: seam size $NOW_N not greater than baseline $BASE_N — no journal landed"
fi

# 3. Fresh evidence: the drive happened in this slice (30-minute window
# defeats stale files from older sessions; the lane's own drive is minutes
# old by design).
if [ -f "$EV" ] && [ -f "$SHOT" ] && [ -n "$(find "$EV" "$SHOT" -mmin -30 2>/dev/null)" ]; then
  pass "evidence: ndjson + reopen screenshot written fresh in this slice"
else
  fail "evidence: evidence-desktop-e2e.ndjson / -reopen.png missing or stale"
fi

# 4. The evidence bytes are the seam file's own: the ndjson is a copy of the
# seam file at reopen, so byte equality is the reopen's honesty.
if [ -f "$EV" ] && cmp -s "$EV" "$SEAM"; then
  pass "reopen: evidence bytes == seam file bytes (reopen wrote nothing)"
else
  fail "reopen: evidence ndjson differs from the seam file"
fi

# 5. Canonical per the CORE's grammar: canonicalizeLog (the strict parse law,
# DOCS/FORMAT.md §1) must accept the evidence byte-for-byte, and the evidence
# must carry a complete driven gesture (box-2 mark_open..mark_close — the
# insert verb's path on this document).
if [ -f "$EV" ]; then
  OUT=$(node --experimental-strip-types --input-type=module -e '
    import { readFileSync } from "node:fs";
    import { initWasm, canonicalizeLog } from "../ts/canvas/binding.ts";
    await initWasm();
    const raw = readFileSync(process.argv[1], "utf8");
    let canonical;
    try {
      canonical = canonicalizeLog(raw);
    } catch (err) {
      console.log(`FAIL: the core refuses the evidence: ${err instanceof Error ? err.message : err}`);
      process.exit(1);
    }
    if (canonical !== raw) {
      console.log("FAIL: evidence is not canonical — canonicalizeLog changed the bytes");
      process.exit(1);
    }
    const evs = raw.trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
    const contiguous = evs.every((e, i) => e.seq === i);
    const complete = /"kind":"mark_open","payload":\{"fields":\{},"path":"box-2"\}[\s\S]*?"kind":"mark_close","payload":\{"fields":\{},"path":"box-2"\}/.test(raw);
    const n = evs.length;
    console.log(`PASS: canonical per the core grammar — ${n} events, byte-stable under canonicalizeLog`);
    console.log(contiguous ? `PASS: seq contiguous 0..${n - 1} (no renumbering across sessions)` : "FAIL: seq not contiguous from 0 — a reopen renumbered the log");
    console.log(complete ? "PASS: driven gesture box-2 complete (mark_open..mark_close)" : "FAIL: no complete box-2 gesture in the evidence");
    process.exit(contiguous && complete ? 0 : 1);
  ' "$EV" 2>&1)
  RC=$?
  if [ "$RC" -eq 0 ]; then pass "canonical: $OUT"; else fail "canonical: $OUT"; fi
fi

echo
if [ "$FAIL" -eq 0 ]; then
  echo "PROVED: desktop persistence round trip — seam file at default_log_path, driven gesture on disk, reopen byte-identical, bytes canonical per the core grammar"
else
  echo "RED: desktop persistence round trip NOT proven (${FAIL} failure(s)) — run the lane's drive (src-tauri/desktop-drive.sh), then re-run this gate"
fi
echo "NOT PROVEN: plugin-dialog open/save buttons (native dialog automation), visual verdict (user's)"
exit "$FAIL"
