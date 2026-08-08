# Tasks: model-contract

Build only after the user promotes the wedge and approval boundary. The tape remains
the offline fixture; it is not evidence that a live provider works.

- [x] 1.1 Freeze the first-user corpus: 20 natural-language briefs covering a landing
      page, portfolio, interactive demo, and small tool, plus adversarial and refusal
      cases. Record expected artifact behavior and manual baseline.
  - Verify: `node tasks/check-spec-contract.mjs model-contract && test -s apps/model-contract/corpus.json && node --experimental-strip-types --test apps/model-contract/test-corpus.ts`

- [x] 2.1 Add the provider seam and boundary parser. It returns a typed proposal packet
      or a named `model_untyped_output` refusal; raw output is never executed or logged
      as document state.
  - Verify: `node --experimental-strip-types --test apps/model-contract/test-boundary.ts`

- [x] 3.1 Implement staged work orders with explicit scope, source head, budget,
      approval boundary, retry cap, and one recommended next action.
  - Verify: `node --experimental-strip-types --test apps/model-contract/test-work-order.ts`

- [x] 4.1 Add a fixture-backed provider report parser and scorer. A user-requested
      provider run may later supply the fixture, but the implementation gate never
      calls a network provider, opens a GUI, or requires credentials.
  - Verify: `node --experimental-strip-types --test apps/model-contract/test-provider-report.ts`

- [x] 5.1 Prove one natural-language brief through structure -> content -> design ->
      behavior -> review -> publish -> reopen, with human acceptance at each mutating
      boundary and no tape result counted as live evidence.
  - Verify: `node --experimental-strip-types --test apps/model-contract/test-live-loop.ts`

- [x] 6.1 Prove the user-boundary quality contract through pure responsive-layout,
      interaction, deterministic-publish, and reopen tests at 320px, 768px, and 1440px.
      Do not serve the surface or invoke browser tooling; visual review is user-owned.
  - Verify: `node --experimental-strip-types --test apps/model-contract/test-quality.ts`

- [x] 7.1 Run the smallest commercial experiment: one named user completes and repeats
      the value event. Record price, provider cost, compute, storage, review cost, and
      gross margin; otherwise leave the line `NOT PROVEN`.
  - Verify: `test -s tasks/model-contract-review.md`
