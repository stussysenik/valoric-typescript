# Proposal: factory

## Why

The repository records completion in several durable files, but an agent must currently
edit each record by hand. That makes a green implementation easy to leave half-recorded
and makes the next session reconstruct state from prose.

## What changes

- Add a deterministic factory command for status and task closure.
- Require a task's declared `Verify:` command to pass before changing completion records.
- Update the OpenSpec checklist, `tasks/state.json`, `tasks/session.log`, and
  `tasks/SESSION.json` as one local transaction.

## What this refuses

- No automatic commits, pushes, merges, or decision promotion.
- No automatic visual approval or browser inspection.
- No replacement of the OpenSpec CLI or the cumulative `verify.sh` gate.
- No network service or daemon.
