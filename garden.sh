#!/usr/bin/env bash
# garden.sh — the daily garden loop: tend + research + build, compounded
# across sessions. The "company OS mode" entry point.
#
# One bounded iteration per invocation: fold the corpus -> synthesize the
# daily plan -> (research) -> tend the tree through the factory -> journal ->
# write the handoff. Resumes from tasks/garden/harden.md across sessions.
#
# Usage:
#   ./garden.sh            full loop: driver -> research -> tend
#   ./garden.sh plan       driver only — print the daily plan, do not build
#   ./garden.sh research   driver + print research commands (run these, then
#                          feed findings back as tasks/garden/daily/research-<today>.json)
#   ./garden.sh tend       skip to tending: read today's plan + handoff, build
#
# The actual build runs through the garden opencode agent (./opencode run
# --agent garden), which executes the factory pipeline in a bounded context.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

MODE="${1:-full}"
TODAY="$(date +%Y-%m-%d)"
DAILY_DIR="tasks/garden/daily"
DAILY_PLAN="$DAILY_DIR/$TODAY.md"
RESEARCH_OUT="$DAILY_DIR/research-$TODAY.json"

echo "garden loop — $TODAY (mode: $MODE)"

# --- 1. RUN THE DAILY DRIVER (folds corpus, reads queue, writes plan) -------
if [ "$MODE" = "full" ] || [ "$MODE" = "plan" ] || [ "$MODE" = "research" ]; then
  echo "→ running daily driver (fold corpus + synthesize plan)…"
  node tasks/garden/daily-driver.mjs
fi

if [ ! -f "$DAILY_PLAN" ]; then
  echo "garden: no daily plan at $DAILY_PLAN — driver failed?" >&2
  exit 1
fi

# --- 2. PLAN-ONLY: print and stop -------------------------------------------
if [ "$MODE" = "plan" ]; then
  echo "== plan written. Review it, then run: ./garden.sh research =="
  exit 0
fi

# --- 3. RESEARCH: print the commands the session runs -----------------------
if [ "$MODE" = "full" ] || [ "$MODE" = "research" ]; then
  echo "== RESEARCH PHASE =="
  if [ -f "$RESEARCH_OUT" ]; then
    echo "   research artifact already present ($RESEARCH_OUT)."
    echo "   Validate: node tasks/garden/research.mjs parse < $RESEARCH_OUT"
    echo "   To force re-run: rm $RESEARCH_OUT && ./garden.sh research"
  else
    # Extract the research target from the plan (the line after ## RESEARCH TARGET).
    TARGET="$(awk '/^## RESEARCH TARGET/{flag=1;next} /^##/{flag=0} flag && /\S/' "$DAILY_PLAN" | head -1)"
    TARGET="${TARGET:-DX tooling trends for local-first document pipelines}"
    echo "   target: $TARGET"
    echo "   Run these commands in a research session (web_search / WebFetch),"
    echo "   then write the findings array to $RESEARCH_OUT:"
    echo ""
    node tasks/garden/research.mjs command "$TARGET"
    echo ""
    echo "   Output schema for $RESEARCH_OUT:"
    echo '   { "findings": [ { "claim":"...", "mechanism":"spec-requirement|gate|refusal-rule|prompt|brief", "path":"...", "evidence":"...", "gate":"..." } ] }'
    echo "   Refused findings (no mechanism/path) are dropped — zero bytes, named."
    echo "   Validate before tending: node tasks/garden/research.mjs parse < $RESEARCH_OUT"
  fi
fi

# Stop here for research mode (run the commands, write the artifact, then
# re-run in 'full' or 'tend' to consume it).
if [ "$MODE" = "research" ]; then
  echo "== research commands printed. Run them, write $RESEARCH_OUT, then: ./garden.sh tend =="
  exit 0
fi

# --- 4. TEND: hand the daily plan to the garden agent -----------------------
if [ "$MODE" = "full" ] || [ "$MODE" = "tend" ]; then
  echo "== TEND PHASE =="
  echo "   plan:     $DAILY_PLAN"
  echo "   handoff:  tasks/garden/handoff.md"
  [ -f "$RESEARCH_OUT" ] && echo "   research: $RESEARCH_OUT" || echo "   research: (none — run ./garden.sh research first for evidence-grounded building)"
  echo ""

  if ! command -v opencode >/dev/null 2>&1; then
    echo "garden: opencode not found — install it to run the tend phase" >&2
    exit 1
  fi

  # Build the brief from the plan + handoff. The garden agent reads these
  # paths itself; we pass a compact instruction so the bounded context starts
  # in the right slice.
  BRIEF="Garden tend — $TODAY. Read tasks/garden/daily/$TODAY.md (thesis+falsifier), tasks/garden/handoff.md, tasks/garden/daily/research-$TODAY.json (if present), tasks/state.json. GRILL the thesis. Execute the work order through the factory. Journal + write the handoff. End with NIGHT_PHASE_DONE or NIGHT_REFUSED."

  echo "   launching garden agent (bounded context, resumes via session id on compaction)…"
  echo ""

  exec opencode run --agent garden --model "${LONG_HORIZON_MODEL:-opencode-go/gpt-5.6-luna}" "$BRIEF"
fi

echo "garden: unknown mode '$MODE' — use full | plan | research | tend" >&2
exit 1
