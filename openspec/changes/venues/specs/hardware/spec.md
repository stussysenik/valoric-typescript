# Spec: venue 16 — Hardware

The falsifiable claim (venues proposal, APP-LADDER venue 16): **hardware
opens only when the document is frozen enough to survive physical
embodiment — and the freeze is a named property test suite, never a date
(proposal open question 3, draft 0.75). Until the freeze passes, this venue
is a spec that refuses to build, by name.** The document, not the device,
is the memory; a device reads emitted data and speaks the documented log
(T24).

## ADDED Requirements

### Requirement: the freeze test is the precondition

The freeze suite SHALL measure all three named properties together, as ONE
suite: format version (the v0.1.0 fixture parses at every release
boundary, the format-freeze law unchanged), replay determinism
(`replay(shuffle(events)) == replay(events)` and reload byte-identity over
a corpus of replayed documents), and a corpus of replayed documents (a
named fixture set, not a promise) asserting byte-identical state. A freeze
failure SHALL refuse the build by name (`venue16_not_frozen`) — the venue
stays a spec and says so.

#### Scenario: build before the freeze

- GIVEN the freeze suite has not passed
- WHEN a build is requested
- THEN the build is refused by name (`venue16_not_frozen`)
- AND the venue remains a spec

#### Scenario: freeze failure

- GIVEN the freeze suite measures format version, replay determinism, and the corpus
- WHEN any of the three properties fails
- THEN the freeze fails as one suite
- AND the build is refused by name

### Requirement: the device reads emitted data, never defines the document

After the freeze, the document SHALL emit the data a device needs, and a
device SHALL read emitted data and speak the documented log. The device
never defines the document: a device that must add a node kind has lost
the boundary and SHALL be refused by name; a device holding a second model
SHALL be refused by name; emitted device data that is not a projection of
the folded state SHALL be refused by name.

#### Scenario: emitted device data

- GIVEN a frozen document
- WHEN the document emits device data
- THEN the emitted data is deterministic and a projection of the folded state
- AND the device reads it without defining the document

#### Scenario: schema edit refused

- GIVEN a device that must add a node kind
- WHEN the device is evaluated
- THEN the device is refused by name (`venue16_schema_edit`)
- AND zero document bytes are appended

### Requirement: refusals are named and byte-neutral

A build before the freeze suite passes SHALL be refused by name
(`venue16_not_frozen`); a device that must add a node kind SHALL be
refused by name; a device holding a second model SHALL be refused by
name; emitted device data that is not a projection SHALL be refused by
name. A refused act SHALL append zero bytes and name the construct; the
document stays valid and replayable.

#### Scenario: byte-neutral refusal

- GIVEN a construct the venue refuses
- WHEN the construct is evaluated
- THEN the refusal names the construct and the rule
- AND zero document bytes are appended

## The refusals (named, never guessed)

| Construct | Refusal |
|---|---|
| A build before the freeze suite passes | `venue16_not_frozen` |
| A device that must add a node kind | `venue16_schema_edit` |
| A device holding a second model | `venue16_second_model` |
| Emitted device data that is not a projection | `venue16_emission_drift` |

## The round trip (the gate)

1. The freeze suite measures format version, replay determinism, and the
   corpus together; a failure refuses the build by name.
2. After the freeze: emitted device data is deterministic and a projection
   of the folded state.
3. Each refusal above is enforced by name and byte-neutral.
4. A reload replays byte-identically and boots clean (T23).

## Precondition

The last venue, by design (VISION-A4 §5): opened only when the freeze
passes — the freeze is a named test suite, never a date; until it passes,
this venue is a spec that refuses to build.
