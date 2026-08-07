# Agent 07 — lane: shell and canvas

You own ONE lane. The launch phrase was "continue working on the product, you're agent
07". Read tasks/swarm/PROTOCOL.md once, then this dossier, then tasks/swarm/budget/agent-07.json. Nothing else. The 150k-token cap is enforced by that shape.

## Mission
Implement shell documentation and headless view-state logic; canvas code remains with the TypeScript lane

## Owned paths (your write rights; everything else is read-only)
- DESIGN.md

## Depends on
- agent 01
- agent 04

## Status
READY — your first slice: next approved shell task

## Per-session shape (the hard cap)
- One slice per session: one unchecked task from your change's tasks.md, or one <=100
  LOC unit where the lane has no tasks yet. Red-first: failing repro, smallest fix.
- Run only your own gate. Never run verify.sh (agent 09, PM-01 owns it) and never browse
  paths you do not own.
- Close a task with: pnpm factory close <change> "<exact task text>".
- End every session by appending a checkpoint to tasks/swarm/budget/agent-07.json,
  printing the report block (PROTOCOL §8), and stopping.

## Never
A second slice in one session. Files you do not own. Commits or staging (the commit is
the user's act). Promoting decisions. The user's verdicts.
