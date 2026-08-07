# Proposal: rung-11 — generated review, the Braintrust slice

> **Status:** proposed 2026-08-07 — spec + tasks below (spec-only lane; the
> build is a later lane).
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — November: "Rungs
> 09–12 firsts".
> **Language:** TypeScript only — T1 agreed. No new language, no new core
> surface; the reviewer lives at the shell layer beside golem.
> **Depends on:** golem (closed — typed proposals, byte-neutral refusal),
> rung-08 (proposed — whole-app propose/accept/refuse loop), launch-loop
> (closed — the journey packet), design-system (proposed — tokens as rules
> a reviewer can check), T27 L4 (agentic repair is a proposal, never a
> mutation).

## Why

The ladder gate line for rung 11 is the contract: **"eval suite ships per
lane; review is a typed proposal, never prose."** The Braintrust — the
expensive tier, VISION-A4 §6 — is 24/7 peer-grade review of the work,
accepted/refused, all of it tracked. Rung 11 is the seed of that product:
not a human verdict and not prose, but a **generated review** — a typed
critique of a generated proposal that names every violation (rule + path)
and offers a fix, itself a typed proposal through the identical gate.

The falsifiable claim: **a proposal generated for a document is reviewed by
a per-lane eval suite; the review names every violation as a rule + path;
its offered fix is a typed proposal accepted or refused through the same
grammar gate; a refused review changes zero bytes; and the whole exchange —
what was proposed, what was named, what was offered, what was decided — is
reconstructable from the log alone.**

This is the mechanical half of VISION-A4 §4: "every lane ships with its
provisioned eval suite the way every `verify.sh` leg ships with its test."
Golem proved the grammar disposes; rung-11 proves the factory *judges* —
by typed rule, never by sentence.

## The strongest objection

A generated review is only as good as its rule set, and the first rule
set is a design-system contract, not a design verdict: the eval suite can
name violations a machine can check and say nothing about whether the
artifact is useful. If the typed-review loop hides that limit behind
mechanical confidence, it becomes the Braintrust's cheaper failure mode —
a sentence of rules with no user outcome.

## NOT PROVEN

This rung proves the review loop headlessly: typed findings, whole-fix
validation, log-only reconstructability. It does not prove that the
evaluated artifact is good for a user, that a real review is faster than
manual editing, or that the design-system rules capture what a reviewer
would say. Those verdicts stay `NOT RUN: user review required`.

## What it is

`apps/rung-11/` — the generated-review demo, deterministic under node with
the golem tape:

1. **propose** — a prompt yields a whole-app proposal (rung-08's loop) or a
   golem edit proposal; the grammar gate validates it before any byte lands.
2. **review** — a reviewer examines the proposal against the lane's eval
   suite (the frozen rule set: grammar rules, design-system token rules,
   motion token rules, publish rules — whatever the lane's contract names).
   Every finding is typed: `rule`, `path`, severity, and an offered fix op
   set. **A finding that cannot be expressed as typed ops is refused by
   name** — no prose survives the review boundary.
3. **offer fix** — the reviewer's fix is itself a typed proposal, validated
   whole by the grammar before anything is appended. A fix that fails the
   gate is a named refusal, byte-neutral.
4. **accept | refuse** — one verdict per review; an accepted fix journals
   `w:"golem"` and folds grammar-valid; a refused review changes zero bytes
   and the loop continues.
5. **reopen** — reload replays byte-identically and boots clean (T23); the
   review's decisions are readable from the log alone (golem §4.1 law).

The reviewer is a shell-layer function like golem's `propose` — the core
stays blind to it (T1, golem's core-ignorance gate, unchanged).

## What it refuses

- **Prose reviews.** A critique that is not typed ops/rule+path findings is
  refused by name (`rung11_prose_review`) — the same wall rung-08 raised
  for proposals (`rung08_prose_only`), now on the review side.
- **A review that mutates.** A review proposes; it never edits. The fix
  lands only through the accept gate (T27 L4: healing is a proposal, never
  a mutation).
- **Eval suites without a gate.** A rule that cannot be mechanically
  checked is not a rule; the suite ships with its own `verify.sh`-style
  leg (VISION-A4 §4). Nothing is self-certified (law §5).
- **A second model of the document.** The review reads the folded state and
  the proposal through the typed seams; it holds no parallel document.
- **No new event kind.** Findings, verdicts, and accepted fixes are ordinary
  events in the v0.1.0 log (golem's "proposal is an ordinary op" law); the
  review is a *read* over the log, not a new document.
- **No server, no human-in-the-loop.** The Braintrust's human verdicts are
  the product tier, not this rung; this rung proves the generated half
  offline.

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-rung-11.ts` fails red
first, then proves: a proposal is reviewed; every finding is a typed
rule+path; an offered fix is validated whole before append; a fix that
fails the gate is refused byte-neutral and named; a prose review is refused
by name with zero bytes; an accepted review journals `w:"golem"` and folds
grammar-valid; reload replays byte-identically; the review decisions are
recoverable from the log alone; the eval suite's own leg runs in
`verify.sh` (delivered to PM-01).

## Open questions

1. **Which lane's eval suite proves the rung?** The ladder names the method
   ("ships per lane"); one lane's contract must be the first reviewed
   artifact. Recommendation: the rung-08 whole-app proposal reviewed
   against the design-system token rules (a hard, machine-checkable
   contract). Confidence 0.8 — the lane choice is a teacher call, not a
   law.
2. **Where the review record lives.** Golem's refusal record is log data
   (golem §4.1); a review's verdict should be equally reconstructable.
   Recommendation: verdict + findings as events, no side file.
   Confidence 0.85.
3. **The human verdict stays a user act** (law §9, design-system R5): the
   rung proves the generated review; the human "accepted/refused" product
   tier is October's consultation horizon, not this rung. Confidence 0.9.

## What closes it

1. `openspec/changes/rung-11/` ships proposal + spec + tasks (this lane).
2. `apps/rung-11/` ships: the propose → review → offer → accept/refuse →
   reopen loop, the per-lane eval suite, refusal list, host page, gate leg.
3. `ts/test-rung-11.ts` is the red-first gate; the review is deterministic
   under node (tape when no API key).
4. The rung leg is delivered to PM-01, who wires it into `verify.sh`
   (PROTOCOL §3) with `PROVED: rung 11 —` quoted; the browser probe is
   session evidence and the verdict stays the user's (Face Law).
