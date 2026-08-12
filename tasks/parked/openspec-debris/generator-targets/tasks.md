# Tasks: generator-targets

Owner: lane 04. Reuse the existing adapter registry and emitters where possible. Do not
modify `core/` for a target name. Each task is headless and red-first.

- [ ] 1.1 Add the chooser contract and red-first registry test for the four initial JS/TS
      entries.
  - Acceptance: the test fails for missing entries, fixtures, contracts, or capability
    metadata before the chooser lands.
  - Verify: `node --experimental-strip-types --test ts/test-generator-targets.ts`
  - Paths: `ts/test-generator-targets.ts`, `ts/adapters/registry.ts`
  - NOT PROVEN: target quality.

- [ ] 1.2 Add typed target selection as projection metadata.
  - Acceptance: changing target does not alter the canonical document fingerprint and
    persists through the existing project seam.
  - Verify: `node --experimental-strip-types --test ts/test-generator-targets.ts`
  - Paths: `ts/adapters/selection.ts`, `ts/test-generator-targets.ts`
  - NOT PROVEN: hosted persistence.

- [ ] 1.3 Complete deterministic manifests and source-path traceability.
  - Acceptance: each target emits identical package and manifest bytes twice, with every
    file mapped to a canonical path or declared runtime entry.
  - Verify: `node --experimental-strip-types --test ts/test-generator-targets.ts`
  - Paths: `ts/adapters/manifest.ts`, `ts/test-generator-targets.ts`
  - NOT PROVEN: equivalent runtime behavior.

- [ ] 1.4 Pin target-specific refusal fixtures.
  - Acceptance: unsupported motion, resource, and component constructs are refused by
    target and path before publish; canonical bytes remain unchanged.
  - Verify: `node --experimental-strip-types --test ts/test-generator-targets.ts`
  - Paths: `ts/adapters/target-refusals.ts`, `ts/test-generator-targets.ts`
  - NOT PROVEN: repair success with a live provider.

- [ ] 1.5 Add the chooser to the launch demo and run the target-blind gate.
  - Acceptance: a user can select each initial target from the same fixture and the launch
    packet records the selected target and refusal results.
  - Verify: `node --experimental-strip-types --test ts/test-generator-targets.ts && bash -lc 'if rg -n "react|flutter|svelte|vue|jsx|widget" core/src core/tests; then exit 1; else exit 0; fi'`
  - Paths: `apps/launch-demo/main.ts`, `ts/test-generator-targets.ts`
  - NOT PROVEN: user preference, visual quality, and framework runtime parity.
