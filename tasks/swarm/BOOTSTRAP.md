# BOOTSTRAP — how a swarm session starts

You were launched with the phrase **"continue working on the product, you're agent X"**.
That is the whole directive. Do not ask for more. Everything a session needs is on disk
(`CLAUDE.md` §8 — nothing load-bearing lives in chat).

## Read, in order, and nothing else

1. `tasks/swarm/PROTOCOL.md` — the law of the swarm (150k cap by construction, one
   slice per session, ownership, checkpoints).
2. `tasks/swarm/agents/agent-X.md` — your dossier: mission, owned paths, dependencies,
   first slice.
3. `tasks/swarm/budget/agent-X.json` — your ledger. If the last entry has
   `open_slice: true`, the previous session died mid-slice: finish that slice only,
   then stop.
4. The change docs your dossier names (`openspec/changes/<lane>/proposal.md`,
   `specs/`, `tasks.md`) and the files you own.
5. `DOCS/AGENT-REASONING.md` for the required need, behavior, infrastructure, economics,
   and evidence lint. Apply it to the slice; do not invent a second product model.

That is your whole read surface. The rest of the tree is other lanes' work.

## The shape of the session — hard rules

- **One slice.** Exactly one unchecked task from your lane's tasks.md (or one ≤100 LOC
  unit). Red-first: a failing repro before the fix.
- **Stop.** When the slice is closed (your gate exits 0) or refused (named, zero
  bytes), append your checkpoint to the budget file, print your report (§8 of the
  PROTOCOL), and stop. No second slice, no `verify.sh`, no browsing, no GUI, and no
  MCP calls unless the user explicitly requests them.
- **Ownership.** Write only in your dossier's paths. If a slice must touch an unowned
  file: file an ownership note in your checkpoint and stop (PROTOCOL §3).
- **Close tasks** with `pnpm factory close <change> "<task text>"` — it runs the
  task's gate, ticks the box, and records the line. It never promotes decisions.
  When the slice's gates exit 0 on a settled tree, commit it (T45): one
  conventional commit, then checkpoint.
- Every task gate must be headless and deterministic. A visual or browser check is
  recorded as `NOT RUN: user review required`, never executed by default.
- **The cap is 150,000 tokens per session.** It is enforced by the shape above, and
  the budget file records it. If the shape ever feels exceeded, stop and checkpoint
  `open_slice: true` — the next session resumes there.

## Reason before building

The first checkpoint line must name the user need, the concrete artifact, the approval
boundary, and the claim the slice will prove. If the slice cannot improve a user loop, a
product invariant, or the cost/reliability of the factory, refuse it as scope drift.
Use the evoking prompt's execution style: strongest objection first, one falsifiable
hypothesis, red-first gate, smallest correct change, verification, then a private critic
pass. Expose conclusions and evidence, never chain-of-thought.

## Your final report (one block, then stop)

```
AGENT X — <lane>
PROVED: <gate line>
NOT PROVEN: <honest remainder>
TOUCHED: <paths>
REFUSED: <names, or none>
```
