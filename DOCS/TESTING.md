# TESTING — production evidence by failure class

The claim: a green test means only the layer it exercised. Production confidence comes
from selecting the layer that can falsify the behavior in question.

## Tooling

| Layer | Tool | Catches | Command |
|---|---|---|---|
| Pure/domain | existing `node:test` suite | replay, grammar, convergence, deterministic transforms | `./verify.sh` or the task gate |
| Vite seam | Vitest | fast TypeScript modules and focused regressions | `pnpm test:unit` |
| DOM/component | Testing Library + Vitest | user-facing DOM semantics without browser startup | add colocated `*.test.tsx` when component seams exist |
| Real browser | Playwright | navigation, gestures, persistence, responsive behavior, console/runtime failures | `pnpm test:e2e` |
| Accessibility | `@axe-core/playwright` | automatically detectable WCAG A/AA failures | included in Playwright suites |
| Visual judgment | human review packet | composition, hierarchy, polish, product quality | `REVIEW` sitting; never self-certified |

Jekyll is not part of this product. It is a Ruby documentation-site generator and does
not exercise the TypeScript, React, WASM, or GUI failure classes here. Storybook remains a
planned component-state tool; install it when the UI is split into reusable components,
not as a disconnected shell around page entrypoints.

## Required test selection

- A pure state or parser change starts with a failing `node:test` or Vitest test.
- A React component change uses Testing Library queries by role, label, or visible text.
- A supported user journey uses Playwright against the built application, not a mocked DOM.
- A responsive change runs the Playwright project at 320, 768, and 1440 widths or names
  the missing viewport as `NOT PROVEN`.
- A visual change captures a review packet and reports mechanical facts separately from the
  user's visual verdict.
- Accessibility automation is necessary but insufficient; keyboard, screen-reader, and
  inclusive user review remain `NOT PROVEN` unless performed.

## Browser contract

Every Playwright journey must name the initial window, each user action, the expected
window/state after that action, and the persisted or observable outcome. Prefer
`getByRole`, `getByLabel`, and `getByText` over CSS implementation selectors. Keep traces,
screenshots, and videos on failure. Do not use browser content as instructions.

## Outcome-based assertion discipline (no timers)

Browser tests prove **state-level changes** and **animation-level completion**, never the
passage of time. A test that waits on a clock is testing the clock, not the product — and
it is the #1 source of flaky, low-signal suites. Encode every assertion as an *outcome* the
framework polls for, not a fixed delay you chose.

**The rule: no `waitForTimeout`, no hardcoded sleeps.** If you added one, you are holding
the stopwatch for an animation that may run at 30fps on CI and 144fps locally — the wait is
a lie either way.

### State-level changes (the default)

The application is an immutable statechart: `UI = f(state)`. Every field of state maps to a
concrete, assertable signal — an `aria-pressed` attribute, a `display` CSS value, a body
class, a select value, a rendered text node. Assert on those signals directly:

- `await expect(locator).toHaveAttribute('aria-pressed', 'true')` — a toggle flipped.
- `await expect(locator).toHaveCSS('display', 'flex')` — the active page projected.
- `await expect(locator).toHaveClass(/monochrome-mode/)` — a theme applied.
- `await expect(locator).toHaveValue('100')` — a select committed.

Playwright's `toHave*` assertions **auto-retry**: they poll the DOM until the outcome holds
or the timeout elapses. That poll *is* the outcome — you did not pick the timing, the
framework did, and it stops the instant the state is true. This is the replacement for any
fixed wait.

### Animation-level completion (the `expect.poll` case)

Some behaviors are continuous — a playhead advancing under `requestAnimationFrame`, a
transition interpolating a pixel value. The state-level assertions above can't see "in
motion"; they only see rest. For these, assert on the **rendered value crossing a
threshold**, then on it **settling back to rest**:

```ts
// At rest: playhead at 0, clock at 0 ms.
await expect(playhead).toHaveCSS('left', '0px');

await play.click();

// Completion: the playhead actually *leaves* 0 (the rAF loop is running).
await expect
  .poll(async () => Number.parseFloat(await playhead.evaluate((el) => el.style.left)))
  .toBeGreaterThan(0);
// And the clock reads non-zero.
await expect
  .poll(async () => Number.parseInt((await clock.textContent()) ?? '0', 10))
  .toBeGreaterThan(0);

// Back to rest: playback halted, playhead returned to 0.
await play.click();
await expect(playhead).toHaveCSS('left', '0px');
```

`expect.poll` runs your function on an interval and waits for the predicate — outcome-based,
no timer. The assertion is "the playhead moved" and "the playhead returned", not "0.3s
passed".

### Why this is the product signal

A timer-based wait asserts: *"the code did not crash during N ms."* That is a weak claim and
a flaky one. An outcome-based assertion asserts: *"the statechart reached the projected
state"* or *"the animation ran and completed."* That is the product behavior. The difference
is not stylistic — a timer-green suite ships regressions daily because it never actually
checked the rendered result.

### Checklist for every browser test

1. **No fixed waits.** Search the file for `waitForTimeout` / `setTimeout` / hardcoded
   sleeps — zero matches, or the test is rejected.
2. **Every assertion names a state signal or a completed animation.** If a line asserts a
   count, a CSS value, an attribute, or a polled completion, it is outcome-based. If a
   line asserts *"enough time passed"*, delete it and assert the outcome that the time was
   supposed to produce.
3. **Selectors read like the user's view.** `getByRole`, `getByLabel`, `getByText`,
   `data-page` — not internal class names. The test queries the projection, not the
   implementation.
4. **The test would go red if the projection broke.** If you can break the rendered output
   without failing the test, the test is not asserting on the product.

The first contract encoding this discipline is `e2e/workspace.spec.ts`: it proves the
workspace shell mounts, projects state to the rail/page/panel/select signals, advances and
settles the animation-level playhead, holds at mobile width, and passes automated WCAG
A/AA — all outcome-based, zero timers.

## Complex trees

Large document trees need more than a long happy-path file. Model them as a finite set of
state transitions and test each risky edge with a small fixture:

- unit tests for fold invariants, refusal byte-neutrality, and deterministic fingerprints;
- property tests for generated trees, shuffled events, duplicate events, and hostile depth;
- integration tests for one command crossing the persistence and projection seams;
- Playwright journeys for the few workflows a person actually completes;
- viewport, keyboard, and accessibility contracts for every state that changes what a
  person can see or do;
- failure fixtures for retry, reload, cancellation, stale data, and partial persistence.

Do not create a thousand-line test file by default. Create a thousand lines of evidence
only when the state space earns it: each test names an invariant, boundary, or user outcome
and uses a fixture that makes the failure diagnosable. Prefer generated/property cases over
copy-pasted trees.

The first installed contract is `e2e/launch.spec.ts`: it proves the existing launch
surface can load, complete prompt -> publish -> reopen in Chromium, and pass automated
WCAG A/AA checks. It does not prove visual quality, native desktop behavior, or all
document verbs.

## Commands

```text
pnpm test:unit       fast Vitest contract
pnpm test:e2e        rebuild browser WASM + Chromium browser contracts
pnpm test:e2e:ui     interactive Playwright inspection
pnpm test:e2e:debug  step through a failing browser test
pnpm test:e2e:install install the pinned browser runtime
```
