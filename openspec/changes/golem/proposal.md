# Proposal: golem — the model proposes, the grammar disposes

> **Status:** proposal + spec. No code until the user approves.
> **Release:** v0.7.0 — "the golem proposes" (`DOCS/ROADMAP.md`).
> **Depends on:** `expr` closed and gate-green. `emit-react` recommended but not
> required. T7 (homoiconic document).

## Why

`w: "golem"` has been a writer tag with nothing behind it since `ledger` §2. This release
puts a model behind it — and the interesting part is how little new machinery that takes,
which is the point.

A proposal is **an ordinary op**. It goes through the identical grammar gate a human's
drag faces. It coalesces the same way, inverts the same way, folds the same way, and
undoes the same way. There is no proposal subsystem, no staging area, and no second code
path — because a second code path is how "the type system disposes" degrades into a
slogan with an escape hatch.

The accept/reject record needs no feature either: it is already in the log by
construction (`VISION.md` §5). What was proposed, what was refused, why, how long the
human took to decide — all of it is a read of the structure that already holds the
document.

**A note on the two "threes", so it is not re-derived.** `DOCS/PRODUCT.md` locks what a
person can *do* — point, describe, rewind. `DOCS/VISION.md` §1 names the three editing
*verbs* — point, wire, describe motion. Different axes, both true. This release is
PRODUCT's "describe"; it is not a fourth verb.

## What Changes

- **The golem field.** A sentence in, a set of proposed ops out. The model call lives at
  the shell layer; nothing under `core/` learns that a model exists.
- **The grammar gate.** Proposed ops are validated against the same rules a human op
  faces — path validity, field types, integers only, expression well-formedness, depth
  bound. A refusal names the rule and the offending path **on screen**.
- **Refusal is byte-neutral.** A rejected proposal leaves the document byte-identical.
  Nothing partial lands, and nothing is "cleaned up afterwards" — that is the gate.
- **Acceptance is an ordinary commit.** An accepted proposal is one op with `w: "golem"`,
  undoable with one ⌘Z like anything else.
- **The rejection rate is measured and printed.** Not hidden, not tuned away. See below.

## What This Change Does Not Do

- **No agentic loop, no tool calling, no multi-turn planning.** One sentence, one set of
  proposed ops, one verdict.
- **No model-specific logic in the core.** The core validates ops; it does not know where
  they came from beyond the writer tag.
- **No training, no fine-tuning, no corpus export.** The corpus accumulates in the log by
  construction; using it is a later change with its own consent question.
- **No streaming partial application.** A proposal is accepted or refused whole. Partial
  application would make refusal non-byte-neutral, which breaks the gate.

## The honest gate

`DOCS/ROADMAP.md` names this and it is worth restating, because it is the one gate here
that can embarrass us: **measure the rejection rate.** If the grammar refuses so often
that the loop is annoying rather than magic, `VISION.md` §10 says the grammar is too
tight — and that finding **ships as a dated decision, not as a quiet retune of the
rules.** A silently loosened grammar is how "the type system disposes" becomes theatre.

## Success criteria

- A rejected proposal leaves the document byte-identical, and the refusal is readable
  from the log alone.
- An accepted proposal is one op, undoable with one ⌘Z, indistinguishable in structure
  from a human's.
- The refusal reason appears on screen naming the rule and the path.
- The gate prints the measured rejection rate over a fixed prompt set.
- No file under `core/` references a model, a provider, or a prompt.

## Open questions for the user

- **Which model, and where the key lives.** A `DECIDE` sitting. Recommendation: one
  provider behind one interface at the shell layer, chosen for latency, because
  `DOCS/PRODUCT.md` puts first token under 1s. *Confidence 0.7 — the user owns this.*
- **What the fixed prompt set is.** Recommendation: twenty sentences the user writes
  themselves against a real document, frozen before the first measurement, so the
  rejection rate cannot be gamed by choosing friendlier prompts later.
  *Confidence 0.9.*
- **Whether a refusal is shown as an error or as an offer.** A face decision and a
  `REVIEW` sitting. *No recommendation.*
