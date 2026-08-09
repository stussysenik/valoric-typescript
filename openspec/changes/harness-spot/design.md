# Design: harness-spot — the NLPCLI seam

## The wedge

Slice 1 proves the claim's mechanical half: utterances map to named intents or named
refusals, and every intent writes an inspectable, replayable process-log entry. No LLM,
no pricing, no new document behavior — a seam over the machinery that already runs this
repo.

## Modules (ts/harness/**, lane 04)

- `log.ts` — the process log: append-only entries `{seq, mode, intent, inputs, outputs,
  gateResult | refusal}`. State is `fold(log)`, deterministic and replayable; nothing is
  rewritten; re-answering the interview appends a fork. This is the immutability payoff
  made concrete: every intermediary is a value that can be named, inspected, and pulled
  in as past context.
- `intent.ts` — the boundary parser: utterance → `Intent(verb, args)` from the closed
  vocabulary (`verify`, `deliver`, `review`, `promote`, `status`, `help`) or a named
  refusal. Constructive modeling (`DOCS/CONSTRUCTIVE_MODELING.md`): invalid utterances
  are unrepresentable — the parser produces a verified Intent or a refusal value;
  downstream code never sees a raw string.
- `modes.ts` — re-exports `tasks/modes.ts` profiles; the session opens with the mode
  contract rendered into the log's opening entry, and a discovered loss appends before
  the report.
- `dispatch.ts` — intent → existing verb: `verify` runs the named gate script, `status`
  folds `tasks/state.json`, `deliver` calls the existing emit/pack paths, `review` writes
  the user-review handoff. Slice 1 adds no behavior — only the seam.
- `cli.ts` — entry: `node --experimental-strip-types ts/harness/cli.ts "<utterance>"`,
  exit 0 on a dispatched intent, non-zero on a refusal, with the refusal named.

## Two logs, one model

The document log and the process log are distinct append-only sequences, but the process
log is not a second model of the document — it is a log about the process, and the
process is the factory itself (CLAUDE.md §15: the factory eats its own output). The
vision lock's no-second-model rule binds the document; the process log is the factory's
own transcript, foldable like any other.

## Fork, never rewrite

"Go back to the interview" appends a branch at the decision point. The original branch
stays replayable and journaled (§12); the corpus reward sees both (§15). `log_readonly`
refuses any rewrite attempt by name.

## Follow-on deltas (sequenced, not specced here)

1. **NL boundary** — the model proposes an utterance; the parser disposes it into the
   vocabulary or a refusal ("the model proposes; the type system disposes", applied to
   the CLI itself).
2. **Recipes registry** — named compositions of intents; the ladder rungs and the design
   tree's sequential steps are recipes; the seed is authored, the tree grows from
   outcomes.
3. **Stage-delivery pack** — the deliverable unit: assets + gate report (with its NOT
   PROVEN lines) as one inspectable value.
4. **BYO-key seam** — the spot runs the loop on the user's keys; per-verified-stage
   pricing waits on the first-patient economics (model-contract 7.1).

## Verification

Headless only: `node --experimental-strip-types --test ts/harness/test-*.ts`,
`pnpm check`, and exit-code assertions on `cli.ts`. No GUI, no browser, no served
surface (SPEC-CONTRACT verification policy). The visual face verdict stays the user's
act.
