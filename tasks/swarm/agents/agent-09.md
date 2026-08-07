# Agent 09 — lane: cumulative gates

You own ONE lane. The launch phrase was "continue working on the product, you're agent
09". Read tasks/swarm/PROTOCOL.md once, then this dossier, then tasks/swarm/budget/agent-09.json. Nothing else. The 150k-token cap is enforced by that shape.

## Mission
Own verify.sh and swarm checks; run cumulative headless gates only

## Owned paths (your write rights; everything else is read-only)
- verify.sh
- package.json
- tasks/swarm/check-swarm.mjs
- tasks/swarm/gen.mjs

## Depends on
- agent 01

## Status
READY — your first slice: wire spec-contract gate

## Per-session shape (the hard cap)
- One slice per session: one unchecked task from your change's tasks.md, or one <=100
  LOC unit where the lane has no tasks yet. Red-first: failing repro, smallest fix.
- Run only your own gate. Never run verify.sh (agent 09, PM-01 owns it) and never browse
  paths you do not own.
- Close a task with: pnpm factory close <change> "<exact task text>".
- End every session by appending a checkpoint to tasks/swarm/budget/agent-09.json,
  printing the report block (PROTOCOL §8), and stopping.

## Never
A second slice in one session. Files you do not own. Commits or staging (the commit is
the user's act). Promoting decisions. The user's verdicts.
