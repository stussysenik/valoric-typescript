# Tasks: long-horizon

This is a coordination change. It creates the executable child specifications; it does
not implement the product. Each child owns its code and gate. Lane 01 owns this change.

## Goal definition

- [ ] 1.1 Record the horizon proposal, dependency order, default launch artifact, and
      explicit refusal list.
  - Acceptance: all three child changes and their blocking edges are named.
  - Verify: `bash -lc 'test -f openspec/changes/launch-demo/proposal.md && test -f openspec/changes/representation-workbench/proposal.md && test -f openspec/changes/generator-targets/proposal.md'`
  - NOT PROVEN: user promotion of the default artifact.

- [ ] 1.2 Validate the four change contracts and check that each requirement has a
      scenario and each implementation task has a deterministic `Verify:` command.
  - Acceptance: OpenSpec validation and repository contract checks pass.
  - Verify: `npx openspec validate long-horizon launch-demo representation-workbench generator-targets && node tasks/check-spec-contract.mjs long-horizon && node tasks/check-spec-contract.mjs launch-demo && node tasks/check-spec-contract.mjs representation-workbench && node tasks/check-spec-contract.mjs generator-targets`
  - NOT PROVEN: implementation correctness or visual quality.

- [ ] 1.3 Add the horizon to the durable queue only after dependencies and ownership are
      reconciled with the current worktree.
  - Acceptance: `tasks/state.json` points to one executable next child and no file lane
      collision is introduced.
  - Verify: `bash -lc 'git diff --check && test -f tasks/state.json'`
  - NOT PROVEN: any child behavior.

## Checkpoint

- Human promotes or edits the launch artifact and public demo boundary.
- Human reviews the served face before any Product Hunt claim.
- The first implementation session starts with `launch-demo`, not all children.
