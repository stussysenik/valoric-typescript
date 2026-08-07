# rung-11 refusals — the generated-review rung, what it refuses

The falsifiable claim (openspec/changes/rung-11, specs/review/spec.md): **a
proposal generated for a document is reviewed by a per-lane eval suite; the
review names every violation as a rule + path; its offered fix is a typed
proposal accepted or refused through the same grammar gate; a refused review
changes zero bytes; and the whole exchange — what was proposed, what was
named, what was offered, what was decided — is reconstructable from the log
alone.**

A refused act appends zero bytes and names the construct.

| Construct | Refusal |
|---|---|
| A critique that is not typed rule + path + severity + fix ops | `rung11_prose_review` (zero bytes; no prose survives the review boundary) |
| A review that would edit the document instead of proposing | `rung11_mutating_review` (healing is a proposal — the fix lands only through the accept gate, T27 L4) |
| An offered fix that fails the grammar gate | `rung11_fix_invalid` (validated whole before any byte lands; byte-neutral) |
| A rule without a mechanical check | `rung11_rule_not_mechanical` (a rule that cannot be checked is not a rule, VISION-A4 §4) |
| A finding naming a rule the suite does not know | `rung11_unknown_rule` |
| A finding naming a path the document does not hold | `rung11_unknown_path` |
| A review of a proposal that is not typed ops | `rung11_prose_review` (the same prose boundary, at the proposal) |

## The verdict law

- One verdict per review: an accepted fix journals ONE `w:"golem"` gesture —
  the fix's writes plus the review exchange (`review/<t>/finding` with the
  rule and severity indexes, `review/<t>/verdict` with `accepted: 1`) — so
  the log alone holds what was proposed, named, offered, and decided.
- A refused review changes zero bytes and the loop continues.
- The reviewer is a shell-layer function; the core stays blind to it (T1).
