# Launch-ten templates completed — six new templates gated green (2026-08-08)

## The claim, stated falsifiably

The first ten launch templates ship with the day pass (LAUNCH-01 §"First ten
templates"): hero/landing/product/list/tool/portfolio/dash/marketing/import-demo/
motion-showcase all resolve in the closed registry, each folds grammar-valid,
carries version + lineage, emits at or above the depth floor, re-emits
byte-identically, and the registry union covers the full five-layer ladder —
measured by the gate, never self-reported.

## What shipped (templates/)

- `product.ts` — product page (rung-01 vocabulary): header, hero section with
  display-read stat, two feature rows, footer, content gestures.
- `list.ts` — data-backed list (rung-05): header count, three record rows, one
  content gesture per record, display expr over `list/1.stat`.
- `portfolio.ts` — portfolio grid (rung-01): header count, three project cards,
  footer.
- `marketing.ts` — marketing page (rung-01): header, hero stat section, two
  rows, footer.
- `import-demo.ts` — interactive import demo (rung-02 wire vocabulary): button
  wired to status (`wire:import-demo/1.hit->import-demo/2.status`), typed click
  expr, display expr, clock, section, footer.
- `motion-showcase.ts` — motion showcase (rung-03 motion vocabulary): moving
  box, `expr/clock`, typed timeline via `journalOp(createMotionOp(...))`.
- `registry.ts` — all six registered; 13 templates in the closed set.
- `test.ts` — new test pins the LAUNCH-01 launch-ten contract (all ten ids
  resolve).

## Gates

- 12/12 template tests green under node (11 inherited + the new launch-ten
  pin), deterministically.
- Every new template measured by the gate, not self-reported:
  product 6 comps/1738 B {structure,content,design,style}; list 6/1641 same;
  portfolio 6/1797 same; marketing 6/1786 same; import-demo 6/1909
  {structure,content,design,style,motion}; motion-showcase 5/1468
  {structure,design,style,motion}.
- Registry union covers all five ladder layers — `gateRegistry` ok: true.
- `pnpm check` exit 0 (oxlint clean, tsc --noEmit clean).

## NOT PROVEN (printed, never hidden)

- Visual quality of the six new emitted surfaces — the user's verdict (Face
  Law); the demos serve on :5175.
- The launch-ten line's day-pass economics — a product decision, not a
  gate.

## For PM-01

- Template lane files are mine; no other agent's files touched (registry
  mtimes verified quiet before landing).
- No verify.sh edit, no state.json/session.log write — tree stays
  register-owned while the wave churns.
- Commit + state fold left to the settled-tree register per protocol.
