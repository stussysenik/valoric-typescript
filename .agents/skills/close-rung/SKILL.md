---
name: close-rung
description: Close a rung on the APP-LADDER. Use when building or finishing a rung app (apps/rung-XX/).
---

# Close a Rung

A rung is a tiny, progressively harder application that completes the full
round trip: idea → document → edits → emit → run → review → publish.

## Before you start

1. Read `DOCS/APP-LADDER.md` for the rung's specification
2. Read `tasks/state.json` for the current build state
3. Read the rung's existing directory (`apps/rung-XX/`)
4. Identify the rung's gate from the APP-LADDER table

## The round trip (every rung)

```
input (blank | prompt | codebase)
  → document events
  → fold
  → projections (3 verbs)
  → emitters
  → running artifact
  → review (accept/refuse)
  → publish
  → reopen identical
```

## Implementation procedure

1. Write the rung's failing gate FIRST (red before green)
2. Build the document as events in the rung's `document.ts`
3. Emit using `emitReactFiles()` from `ts/adapters/react/emit.ts`
4. Verify determinism: build twice, same bytes
5. Write the rung's refusal list
6. Run the rung's specific gate
7. Run `pnpm check`
8. Update `tasks/state.json`

## Token discipline

Every rung app uses tokens from `ts/design/tokens.ts`. No hex literals,
no px literals outside the token seam.

## Refusal list

Every rung writes its refusal list: constructs refused by name.
The list goes in the rung's directory as `REFUSALS.md`.

## Gate rules

- The gate must fail red before code lands (repro first)
- The gate is a script that exits non-zero, not a sentence
- Gates print what they did NOT prove
