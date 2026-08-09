# Launch value proof

Gate rule: every task closes only when its `Verify:` command exits 0. Red first.
This change owns only the files named below. Do not edit `verify.sh`, global state, or
another lane's files until a separate wiring task is approved.

## 1. Artifact integrity

- [ ] 1.1 Add a failing launch test asserting that a successful prompt journey packs at
      least one emitted React asset and that unpacked bytes match the preview output.
  - Verify: `node --experimental-strip-types --test ts/test-launch.ts`
  - Files: `ts/test-launch.ts`
- [ ] 1.2 Preserve the preview file set through `runJourney` and pack it into the
      artifact without adding a second document model.
  - Verify: `node --experimental-strip-types --test ts/test-launch.ts && pnpm check`
  - Files: `ts/launch.ts`

## 2. Proof-facing launch surface

- [ ] 2.1 Show emitted file count and fingerprint in the delivery card, and show the
      persisted reopen result after reload. Keep refusal text named and byte-neutral.
  - Verify: `pnpm check`
  - Files: `apps/launch/main.tsx`, `apps/launch/index.html`
- [ ] 2.2 Build the launch app and run a browser probe at 320, 768, and 1440 pixels.
      Record no page errors, no horizontal overflow, successful publish/reopen, and a
      nonzero emitted file count. The visual verdict remains the user's.
  - Verify: `bash apps/launch/build.sh && node --experimental-strip-types --test ts/test-launch.ts`
  - Files: `apps/launch/dist/`, `apps/launch/review-packet/`

## 3. Bounded evidence and commercial gate

- [ ] 3.1 Add a deterministic proof packet generator that records the source revision,
      command, viewport, event count, asset list, fingerprint, timings, refusals, and
      `NOT PROVEN` user/provider/economics claims.
  - Verify: `node --experimental-strip-types --test apps/launch/test-proof-packet.ts`
  - Files: `apps/launch/proof-packet.ts`, `apps/launch/test-proof-packet.ts`
- [ ] 3.2 Record the first-patient ledger for one named user completing the event twice.
      Do not infer price, cost, conversion, or margin from local tests.
  - Verify: `test -s tasks/launch-value-proof-review.md`
  - Files: `tasks/launch-value-proof-review.md`

## 4. Cumulative wiring

- [ ] 4.1 Wire the artifact-integrity leg and proof packet into the appropriate
      cumulative gate only after tasks 1-3 are green. Print explicit `NOT PROVEN`
      lines for visual quality, live provider quality, and economics.
  - Verify: `./verify.sh`
  - Files: `verify.sh`, `apps/launch/leg.sh`

## Deferred by design

- Cryptographic zero-knowledge proofs.
- General KV-cache optimization or provider-specific prompt caching.
- Live model quality claims without an approved provider run.
- Authentication, teams, collaboration, analytics, subscriptions, and a kernel rewrite.
- Teach-yourself-CS content as product surface.
