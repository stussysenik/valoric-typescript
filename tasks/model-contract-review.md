# Model-contract review — the smallest commercial experiment (task 7.1)

Written 2026-08-08 by agent A (artisan session). Every line is what a file system,
suite, or journal record proved, never what a sentence claimed.

## The value event (named, not yet run)

The event is the launch claim, `DOCS/LAUNCH-01.md`: **a person imports or describes a
page, edits the running result, and publishes it without a handoff.** Activation is a
stricter event, `DOCS/LAUNCH-FACTORY.md`: **the user publishes a working artifact they
would show another person.** Completion requires the user to do it once; the experiment
requires a *repeat*.

No individual has completed or repeated the event on this tree:

- the face verdicts are the user's act (`CLAUDE.md §9`) and none are recorded in
  `tasks/state.json`;
- the first patient (rung-04) is user-gated (WEEK-01: Tue Aug 11 — choose the patient);
- no served-surface review line exists in `tasks/session.log` (design-system 5.2 is
  open for that reason).

The named persona is fixed by the model-contract proposal: *a solo creator or small
production team who needs a landing page, interactive demo, portfolio, or small
internal tool finished faster than a handoff.* The specific user who will run the
event is not yet named.

## The economics

| Line | Value | Status |
|---|---|---|
| Price | day-pass hypothesis: the publish lane + demo face hosted on Vercel (DECISIONS T24) | NOT PROVEN — no price set, no payment path, no user asked to pay |
| Provider cost per completed artifact | the fixture-backed provider report parser exists (task 4.1) but no live provider run exists; the tape is explicitly not live evidence (tasks.md preamble) | NOT PROVEN |
| Compute | measured headless numbers exist (fold 0.7ms, render 1.4ms, solves 0.5-0.9ms per the hot-reload measure leg), but no per-user economics were measured | NOT PROVEN |
| Storage | per-user storage cost unmeasured (relay/ledger capacity bounds are capacity proofs, not cost) | NOT PROVEN |
| Review cost | agent-review precision vs human reviewers is NOT PROVEN (`tasks/state.json` not_proven); no human review hours were logged against a user event | NOT PROVEN |
| Gross margin | = price minus the four costs; no price, no costs | NOT PROVEN |

## What closes this line

1. A named user runs the value event once (import or describe → edit → publish) — the
   face verdict and the patient name are the user's acts (law §9).
2. The same user repeats it on a second artifact (the repeat is the experiment).
3. The four costs are recorded against those two events, a price is set, and the margin
   line is filled — or this document keeps its `NOT PROVEN` lines and nothing pretends
   otherwise.

Until then the honest line stands: **no user value event has been observed; price,
provider cost, compute, storage, review cost, and gross margin are NOT PROVEN.**
