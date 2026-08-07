# Spec: venue 13 — Apple lane

The falsifiable claim (venues proposal, APP-LADDER venue 13): **a document
declares intents; the Apple lane emits an intent metadata surface the OS
speaks; an agent acts through the intent — the act journals the same events
on the same document every other verb writes; and a construct the intent
surface cannot express is refused by name, zero bytes.** An intent is a
projection of the folded state, never a second model: intents ride the same
events (venues proposal open question 1, draft 0.8).

## ADDED Requirements

### Requirement: intents are document projections

A document node SHALL declare an intent — a named action, its arguments
drawn from the folded state, its result a set of document edits — and the
emitted intent metadata SHALL be deterministic (identical state → identical
bytes) and a projection of the folded state: it reads fields through the
typed seam, holds no parallel document, and names its arguments by document
path. A device bound to the relay SHALL serve its intents from its local
copy: the intent surface is per-device, the log is shared. The emitted
metadata is data the OS speaks — intent definitions out, events in; no
Swift tooling is written from this repo (T1; T24 extended).

#### Scenario: intent declaration

- GIVEN a state carrying an intent declaration
- WHEN the lane emits
- THEN the emitted intent metadata is deterministic and a projection of the folded state
- AND its arguments are named by document path

#### Scenario: refused intent

- GIVEN an intent whose action is not in the declared set
- WHEN the intent is evaluated
- THEN the intent is refused by name (`venue13_unknown_action`)
- AND zero document bytes are appended

### Requirement: agent acts through the intent on the same log

An external agent SHALL invoke the intent and the invocation SHALL journal
the intent's edits as ordinary events — mark_open..mark_close, one gesture —
through the standard writer, the same grammar gate a human drag faces. The
act is one op, undoable like anything else.

#### Scenario: one gesture, undoable

- GIVEN an agent invokes an intent
- WHEN the invocation journals the declared edits
- THEN the edits fold to the declared result
- AND the act is undoable across the DAG; undo restores the pre-act state

#### Scenario: act out of scope

- GIVEN an agent act that edits outside the intent's declared edits
- WHEN the act is evaluated
- THEN the act is refused by name (`venue13_act_out_of_scope`)
- AND zero document bytes are appended

### Requirement: the intent surface refuses what it cannot express

An intent whose arguments are not document paths SHALL be refused by name;
an intent declaration that is not a document node SHALL be refused by name;
an intent surface holding a second model SHALL be refused by name; and an
unregistered intent target SHALL be refused by the registry law. A refused
act SHALL append zero bytes and name the construct; the document stays
valid and replayable.

#### Scenario: byte-neutral refusal

- GIVEN a construct the intent surface cannot express
- WHEN the intent surface is evaluated
- THEN the refusal names the construct and the rule
- AND zero document bytes are appended

## The refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| An intent whose arguments are not document paths | `venue13_intent_arg_not_path` |
| An intent whose action is not in the declared set | `venue13_unknown_action` |
| An intent declaration that is not a document node | `venue13_intent_not_document_data` |
| An agent act that edits outside the intent's declared edits | `venue13_act_out_of_scope` |
| An intent surface holding a second model | `venue13_second_model` |
| An unregistered intent target | `unregistered_source` (registry law) |

## The round trip (the gate)

1. The intent declaration folds to grammar-valid state.
2. The emitted intent metadata is deterministic (twice, byte-identical).
3. An agent act through the intent journals one gesture; fold(events)
   equals the declared result.
4. The act is undoable across the DAG; undo restores the pre-act state.
5. Each refusal above is enforced by name and byte-neutral.
6. A reload replays byte-identically and boots clean (T23).

## Precondition

Opens only after rung 12 is green (APP-LADDER "Venues that open after the
ladder"): venue 13's build lane starts from this contract, never before the
ladder.
