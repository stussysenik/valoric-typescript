# Spec: launch-demo

The falsifiable claim: **a new visitor understands and completes the Valoric loop in one
short session, with no handoff and no hidden document state.**

## ADDED Requirements

### Requirement: the demo has one canonical journey

The demo SHALL invoke the existing typed journey and SHALL expose one fixture that starts
from a valid derivation source. Its UI state SHALL be a projection of the journey report
and canonical document head, not a second application model.

#### Scenario: clean visitor starts

- GIVEN a clean browser storage and the canonical fixture
- WHEN the visitor starts the demo
- THEN the fixture or brief creates one named project head
- AND the page shows the current step and folded artifact
- AND reload does not create a second project or duplicate events

### Requirement: the primary path is five beats

The demo SHALL expose describe/import, edit, inspect, choose output, and publish/reopen as
one bounded path. Each beat SHALL have one dominant action and a visible result.

#### Scenario: visitor completes the path

- GIVEN the canonical fixture is loaded
- WHEN the visitor changes one meaningful property
- THEN the preview changes from the canonical fold
- AND the representation view shows the corresponding path
- AND the visitor can select an output and publish
- AND reopen restores the published result

### Requirement: refusals are honest and recoverable

The demo SHALL render stable refusal names and a repair hint for invalid input, rejected
proposals, unsupported output, storage failure, and publish failure. Refused operations
SHALL append zero document bytes and SHALL not silently advance the step.

#### Scenario: unsupported action is attempted

- GIVEN an action outside the demo contract
- WHEN the boundary rejects it
- THEN the refusal name and affected path are visible
- AND the canonical log fingerprint is unchanged
- AND the visitor can continue or reset without data loss

### Requirement: launch evidence is mechanically reproducible

The demo SHALL produce a review packet with artifact fingerprint, journey steps, event and
operation counts, selected output, refusal counts, and `NOT PROVEN` claims. Rebuilding
with identical inputs SHALL preserve the canonical artifact fingerprint.

#### Scenario: packet is rebuilt

- GIVEN identical source fixture, runtime version, target, and assets
- WHEN the demo packet is built twice
- THEN the published artifact bytes match
- AND the packet separates mechanical evidence from visual review

### Requirement: the public boundary is safe by default

The public demo SHALL be anonymous and local-first in v1. It SHALL not require a secret
in client code, invoke a billable provider without explicit approval, or persist user
content to a hosted service.

#### Scenario: no network is available

- GIVEN the demo is loaded without network access after its assets are available
- WHEN the visitor uses the canonical fixture path
- THEN the loop remains usable offline
- AND the page states when a live provider path is unavailable
