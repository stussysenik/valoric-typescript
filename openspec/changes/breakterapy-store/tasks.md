# Tasks: breakterapy-store

## Contract first

- [ ] Record provider, merchant-of-record, fulfillment source, production
  domain, subscription tiers, and approver in `DOCS/DECISIONS.md`.
  - Acceptance: every open decision in `proposal.md` has an owner and value.
  - Verify: `node tasks/check-spec-contract.mjs breakterapy-store`

- [x] Add typed Breakterapy catalog model and validation at the document seam.
  - Acceptance: invalid IDs, SKUs, sizes, prices, and availability refuse by
    name before append; valid fixtures fold to a valid state.
  - Verify: `node --experimental-strip-types --test ts/test-breakterapy-catalog.ts`

- [ ] Add deterministic catalog publish and reopen fixture.
  - Acceptance: same source head and version produce identical bytes; artifact
    contains no commerce secrets or customer data.
  - Verify: `node --experimental-strip-types --test ts/test-breakterapy-publish.ts`

## Authoring surface

- [ ] Add Breakterapy staging project bootstrap to the existing Tauri workspace.
  - Acceptance: project is visibly staging-only, loads offline, and exposes
    catalog preview plus the existing Design/Logic/Graph surfaces.
  - Verify: `pnpm check` plus a real desktop/browser boot check.

- [ ] Add typed product and collection graph fixtures.
  - Acceptance: connect, disconnect, undo, reload, and named refusal behavior
    are proven without adding a second graph model.
  - Verify: `node --experimental-strip-types --test ts/test-breakterapy-graph.ts`

## Production boundary

- [ ] Add draft/review/published/retired promotion records.
  - Acceptance: unapproved promotion is byte-neutral; approved promotion
    points production to one immutable artifact; prior versions remain
    addressable.
  - Verify: `node --experimental-strip-types --test ts/test-breakterapy-promotion.ts`

- [ ] Add provider-neutral commerce and webhook contracts.
  - Acceptance: staging uses a fake/test provider; duplicate events are
    idempotent; invalid signatures and mappings are named refusals; production
    does not start with incomplete configuration.
  - Verify: `node --experimental-strip-types --test ts/test-breakterapy-commerce.ts`

## Launch verification

- [ ] Run the cumulative gate and review the production storefront at 320, 768,
  and 1440 pixels.
  - Acceptance: all mechanical gates pass; human approves content, visual
    hierarchy, checkout copy, subscription terms, and mobile purchase flow.
  - Verify: `./verify.sh`
  - NOT PROVEN: conversion, payment settlement, fulfillment timing, refunds,
    tax behavior, and provider incident recovery until the real production
    credentials and provider sandbox are exercised.
