# Tasks: generation-quality

- [x] 1.1 Add the long-brief boundary and deterministic plan. It preserves the
      original text, supports at least 650 words, and refuses empty or over-budget
      input by name.
  - Verify: `node --experimental-strip-types --test apps/model-contract/test-brief.ts`
- [ ] 1.2 Thread the plan through structure, content, design, behavior, repair,
      and publish-preflight packets.
  - Verify: `node --experimental-strip-types --test apps/model-contract/test-live-loop.ts`
- [ ] 1.3 Add region, state, action, and runtime evidence to the artifact quality
      packet; reject missing evidence before publish.
  - Verify: `node --experimental-strip-types --test apps/model-contract/test-quality.ts`
- [ ] 1.4 Add a served-browser review packet at 320/768/1440. The packet is
      evidence for the user and never self-certifies visual quality.
  - Verify: `pnpm check`
