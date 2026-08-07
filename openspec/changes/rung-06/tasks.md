# Rung 06 — multi-surface doc (one document, three emitters)

Gate rule: a task closes only when its `Verify:` command exits 0. Red first —
the repro test fails before the rung's code lands. No task touches
`verify.sh`, `tasks/state.json`, `tasks/session.log`, or another rung's
files; the session wires the gate legs sequentially (PM-01 wires the
verify.sh leg).

## 1. The change

- [x] 1.1 The rung's repro test exists and fails red: `apps/rung-06/test.ts`
      asserts the multi-surface round trip (one document, deterministic
      react + svelte + vue emits, leaf round trip through the registered
      importers) against `apps/rung-06/` before the rung code lands.
  - Verify: `bash -lc 'test -f apps/rung-06/test.ts && grep -q rung06 apps/rung-06/test.ts'`
- [x] 1.2 The change is specified: proposal + specs + tasks land under
      `openspec/changes/rung-06/` with the falsifiable claim up top and the
      leaf-scoped round trip boundary named.
  - Verify: `bash -lc 'test -f openspec/changes/rung-06/proposal.md && test -f openspec/changes/rung-06/specs/roundtrip/spec.md'`

## 2. The build

- [x] 2.1 `apps/rung-06/` ships: the one document (canonical log, built
      through the point verb surface), the three emitted apps (react +
      svelte + vue) with host pages, and a build script. The document folds
      grammar-valid; each emit is deterministic on repeat.
  - Verify: `node --experimental-strip-types --test apps/rung-06/test.ts`
- [x] 2.2 Refusal list: `apps/rung-06/REFUSALS.md` names every construct the
      rung refuses (`rung06_one_document`, `unregistered_source`, the
      importers' component-reference refusal) and the full-tree round trip
      boundary; the rung test asserts a refused construct changes zero
      bytes.
  - Verify: `bash -lc 'test -f apps/rung-06/REFUSALS.md && node --experimental-strip-types --test apps/rung-06/test.ts'`

## 3. The run

- [x] 3.1 The three emitted apps build and serve mechanically: the gate leg
      builds each target and serves it on a strict port, HTTP 200, host page
      served (curl + script probe — NOT a mount probe).
  - Verify: `bash -lc 'test -d apps/rung-06/dist && grep -q "rung 06" apps/rung-06/index.html'`
- [x] 3.2 Browser mount probes (session evidence): a real browser loads each
      served target and the DOM contains the document's nodes by
      `data-path`. Recorded in the session gate record as evidence; the
      verdict stays the user's.
  - Verify: `bash -lc 'node --experimental-strip-types --test apps/rung-06/test.ts'`

## 4. Gate

- [x] 4.1 The rung leg is wired into `verify.sh` by PM-01 and prints
      `PROVED: rung 06 — one document emits to react + svelte + vue
      deterministically and a leaf re-imports to the same document events
      (openspec/changes/rung-06)`.
  - Verify: `bash -lc 'grep -q "rung 06" verify.sh'`
- [x] 4.2 The rung's `NOT PROVEN` lines print what the gate did not prove
      (the three browser mount verdicts, the full-tree round trip) — a green
      beside an honest line, per `CLAUDE.md` §5.
  - Verify: `bash -lc 'grep -q "NOT PROVEN" verify.sh'`
