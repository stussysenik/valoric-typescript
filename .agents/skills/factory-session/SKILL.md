---
name: factory-session
description: Run a standard factory session — one verified product slice. Use as the default procedure for any implementation work.
---

# Factory Session

One session, one slice, one gate. The factory method from `DOCS/FACTORY.md`.

## Intent translation (-1 → 0 → 1)

Before touching code:

### -1 → 0: recover the executable intention
```
raw request
  → named user and painful job
  → desired artifact and return trigger
  → constraints, source of truth, and approval boundary
  → discovered loss functions and falsifiers
  → selected mode, smallest success gate, and explicit NOT PROVEN claims
```

### 0 → 1: turn the brief into a verified product change
```
brief → relevant context → one vertical plan → red repro/gate
      → smallest implementation → focused verification → critic pass
      → durable checkpoint → next action
```

## The loop

1. Read `tasks/state.json` for the current queue
2. Pick one work order from `next`, in listed order
3. Read the relevant spec under `openspec/changes/`
4. Write the failing gate/test FIRST
5. Implement the smallest correct change
6. Run the named `Verify:` gate
7. Run `pnpm check` (oxlint + tsc --noEmit)
8. Record in `tasks/session.log` and `tasks/state.json`

## Gates

- A gate is a script that exits non-zero, not a sentence
- `./verify.sh` — the cumulative suite
- `pnpm check` — oxlint + tsc at zero
- Gates print what they did NOT prove
- No visual gate is ever self-certified

## Scope discipline

- Target <100 LOC per atomic batch
- Touch only what the task requires
- No drive-by refactors
- Match existing style with obsessive precision
- One commit per closed phase (GIT-PROTOCOL.md T38)

## Session records

- `tasks/session.log` — what happened, in order
- `tasks/state.json` — where the build stands
- `SESSION.md` — narrative thought-trace
- `SESSION.json` — machine-readable log

## Evidence labels

Every claim carries its label:
- PROVEN: gate ran and exited 0
- INFERRED: consistent with evidence
- HYPOTHESIS: plausible but untested  
- NOT PROVEN: no evidence exists
