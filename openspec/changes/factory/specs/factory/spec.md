# Factory Specification


## ADDED Requirements
### Requirement: close only verified tasks

The factory SHALL resolve exactly one unchecked task by selector, require its nearby
`Verify:` command, run that command from the repository root, and only then mark the task
complete.

#### Scenario: ambiguous selector is refused

- **GIVEN** two unchecked tasks contain the selector
- **WHEN** the agent runs the close command
- **THEN** the command exits non-zero and changes no file

#### Scenario: failed gate is byte-neutral

- **GIVEN** an unchecked task with a declared gate
- **WHEN** the gate exits non-zero
- **THEN** the task and factory records remain unchanged

### Requirement: completion records stay synchronized

After a successful close, the factory SHALL update the task checkbox, record the gate
result in `tasks/state.json`, and append a dated event to both session logs. A repeated
close of the same task SHALL be a no-op with a non-zero status rather than inventing a
second completion.

#### Scenario: successful close is resumable

- **GIVEN** a unique unchecked task and a passing gate
- **WHEN** the agent closes it
- **THEN** a fresh session can identify the checked task and the recorded gate from disk

### Requirement: human-owned records remain human-owned

The factory SHALL NOT alter `DOCS/DECISIONS.md`, parked review sittings, visual verdicts,
or git history.

#### Scenario: human-owned records survive a close

- GIVEN a factory close in progress
- WHEN the close completes
- THEN `DOCS/DECISIONS.md`, parked review sittings, visual verdicts, and git history are unchanged
