# Spec: rung-11 generated review, the Braintrust slice

The falsifiable claim (proposal, APP-LADDER rung 11): **a proposal generated
for a document is reviewed by a per-lane eval suite; the review names every
violation as a rule + path; its offered fix is a typed proposal accepted or
refused through the same grammar gate; a refused review changes zero bytes;
and the whole exchange — what was proposed, what was named, what was
offered, what was decided — is reconstructable from the log alone.**

## ADDED Requirements

### Requirement: the review loop is typed, never prose

A proposal (rung-08's whole-app proposal, or a golem edit proposal) SHALL be
examined by the reviewer against the lane's eval suite, and every finding
SHALL be typed — `rule`, `path`, severity, and an offered fix op set. A
finding that cannot be expressed as typed ops SHALL be refused by name
(`rung11_prose_review`): no prose survives the review boundary. The loop
SHALL run in order: (1) propose — a prompt yields a proposal and the grammar
gate validates it before any byte lands; (2) review — the reviewer checks
the proposal against the frozen rule set, every finding rule + path +
severity + offered fix ops; (3) offer fix — the offered fix is itself a
typed proposal, validated whole by the grammar before anything is appended;
a fix that fails the gate is a named refusal, byte-neutral; (4) accept |
refuse — one verdict per review; an accepted fix journals `w:"golem"` and
folds grammar-valid; a refused review changes zero bytes and the loop
continues; (5) reopen — reload replays byte-identically and boots clean
(T23) and the review's decisions are readable from the log alone (golem
§4.1 law). The reviewer SHALL be a shell-layer function like golem's
`propose` — the core stays blind to it (T1, golem's core-ignorance gate,
unchanged).

#### Scenario: every finding is typed

- GIVEN a proposal to review
- WHEN the reviewer examines it against the lane's eval suite
- THEN every finding carries `rule`, `path`, severity, and an offered fix op set

#### Scenario: a prose finding is refused

- GIVEN a finding that cannot be expressed as typed ops
- THEN the review is refused `rung11_prose_review` by name
- AND zero bytes change

#### Scenario: an offered fix is validated whole

- GIVEN an offered fix
- WHEN it is appended
- THEN it is validated whole by the grammar first
- AND a fix that fails the gate is a named, byte-neutral refusal

#### Scenario: one verdict per review

- GIVEN a completed review
- WHEN the verdict is issued
- THEN an accepted fix journals `w:"golem"` and folds grammar-valid
- AND a refused review changes zero bytes and the loop continues

### Requirement: the first eval suite is machine-checkable

The first eval suite SHALL be the rung-08 whole-app proposal reviewed
against the design-system token rules (proposal open question 1,
recommendation 0.8): a hard, machine-checkable contract — token values,
spacing, type, motion — checked rule by rule against the folded state the
proposal targets. The suite SHALL ship with its own leg (VISION-A4 §4): a
rule that cannot be mechanically checked is not a rule.

#### Scenario: a rule without a mechanical check is not a rule

- GIVEN an eval rule that cannot be mechanically checked
- WHEN the suite ships
- THEN the rule is refused `rung11_rule_not_mechanical` by name
- AND the suite's own leg runs in `verify.sh` (delivered to PM-01)

### Requirement: refusals are named, never guessed

Every refused act SHALL append zero bytes and SHALL name the construct; the
document SHALL stay valid and replayable. The refusal table SHALL be fixed,
not guessed:

| Construct | Refusal |
|---|---|
| A critique that is not typed ops / rule+path findings | `rung11_prose_review` |
| A review that mutates (healing is a proposal, T27 L4) | `rung11_mutating_review` |
| An offered fix that fails the grammar gate | `rung11_fix_invalid` (named, byte-neutral) |
| An eval rule without a mechanical check | `rung11_rule_not_mechanical` |
| A finding naming an unknown rule | `rung11_unknown_rule` |
| A finding naming a missing path | `rung11_unknown_path` |

#### Scenario: a refused review is named and byte-neutral

- GIVEN a refused review act
- THEN the refusal names the construct
- AND zero bytes are appended
- AND the document stays valid and replayable

### Requirement: the round trip closes as the gate

The round trip SHALL close on its gate list: (1) a proposal is reviewed and
every finding is a typed rule + path; (2) an offered fix is validated whole
before append and a fix that fails the gate is refused byte-neutral and
named; (3) a prose review is refused by name with zero bytes; (4) an
accepted review journals `w:"golem"` and folds grammar-valid; (5) a refused
review changes zero bytes and the loop continues; (6) reload replays
byte-identically and boots clean (T23); (7) the review's decisions — what
was proposed, named, offered, decided — are recoverable from the log alone
(golem §4.1 law); (8) the eval suite's own leg runs in `verify.sh`
(delivered to PM-01).

#### Scenario: the gate list holds

- GIVEN a generated proposal and the frozen eval suite
- WHEN the review round trip runs start to finish
- THEN every gate item passes in order
- AND the refusal and replay laws hold throughout

### Requirement: out-of-scope surfaces are named, not built

The rung SHALL have no server and no human-in-the-loop (the human verdict
is the product tier, October's consultation horizon, not this rung); SHALL
add no new event kind (findings, verdicts, and accepted fixes are ordinary
events in the v0.1.0 log); and SHALL hold no second model of the document
(the review reads through the typed seams).

#### Scenario: the review reads through the typed seams

- GIVEN the review exchange
- WHEN the log is read
- THEN findings, verdicts, and accepted fixes are ordinary v0.1.0 events
- AND the review holds no second model of the document
