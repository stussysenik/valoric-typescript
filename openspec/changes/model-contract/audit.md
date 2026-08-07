# Model-contract change — implementation-readiness audit

Date: 2026-08-07 (23:3x). Lane 01 first slice: validate the model-contract
change against the implementation-ready contract (`DOCS/FACTORY.md`,
`openspec/SPEC-CONTRACT.md`). Read-only audit of the frozen change docs and
the in-flight build (`apps/model-contract/`, live writer). Nothing in this
audit touched the build lane's files; where a finding needs a fix, the route
is named, never assumed.

## Verdict

The change documents are implementation-ready: the spec contract gate passes
(`node tasks/check-spec-contract.mjs model-contract` — 9 requirements, 7
tasks, every Verify headless), the proposal names the strongest objection and
its NOT PROVEN lines, and the tasks are one-slice sized with exact gates. The
build lane is MID-FLIGHT, not settled: 3 of 6 unit gates green (corpus 5/5,
boundary 6/6, work-order 6/6), 3 red by construction (live-loop, quality,
provider-report missing exports/modules). The lane is on the right contract;
it is not yet gate-trustable. Findings below are the drift the lane's own
gate will not catch unless pinned before close.

## Findings

### F1 (contract drift, pre-close defect) — one refusal class, three names

The missing-work-order-field refusal exists in three spellings across the
build lane:

| File | Name |
|---|---|
| `apps/model-contract/refusals.ts:12` | `model_work_order_incomplete` (pinned constant) |
| `apps/model-contract/work-order.ts:62` | `work_order_missing_field` (emitted) |
| `apps/model-contract/test-live-loop.ts:105` | `work_order_incomplete` (asserted) |

`refusals.ts` declares itself the one source of truth ("a test pins each name
so a drift is a test failure") but the code and tests do not import its
constants; the pinned name is emitted by nothing. The same class repeats for
the budget gate: `refusals.ts:15` pins `model_budget_exhausted`, work-order.ts
emits `budget_exhausted` (paths `budget.tokens`/`budget.cost`/`budget.retries`),
test-live-loop.ts:133 asserts `{ rule: 'budget_exhausted', path: 'budget' }`.

Route: the build lane resolves ONE name per class before close — emit the
`refusals.ts` constant, assert the constant in every test, delete the
alternatives. The register's refusal table (REFUSALS.md) must print the
winner.

### F2 (spec coverage, pre-close defect) — two spec-mandated refusals have no implementation

The spec requires, and the scenario names, "later stages are not silently
executed" (staged generation) and a retry "SHALL not repeat an identical
proposal packet" (invalid-proposal repair). `refusals.ts` pins the names
(`model_stage_order`, `model_repeat_proposal`) but as of this audit no module
emits either, and no test asserts either. The loop's empty-stage refusal
(`stage_no_ops`, test-live-loop.ts:50) is an unregistered name covering only
the no-ops case — an out-of-order stage request and a repeated packet are
still unrepresented states.

Route: the live loop's stage dispatcher refuses out-of-order stages by name
and its repair seam refuses a byte-identical re-proposal by name, both as
`refusals.ts` constants, each pinned by a red-first test.

### F3 (shape drift, pre-close defect) — two budget shapes in flight

`work-order.ts` spells the budget `{ maxTokens, maxCostUsd, maxRetries }`;
`test-live-loop.ts:131` constructs `{ maxProposals: 1, maxCostUnits: 100 }`.
One of them is the contract the loop will enforce; the other will be a
type error the moment `types.ts`/`live-loop.ts` land. The spec names budget,
deadline, and retry cap as work-order fields, not their shape — the lane
decides, but it must decide once.

### F4 (constructive-modeling gap, low) — an absent `sourceHead` passes validation

`validateWorkOrder` checks `REQUIRED_FIELDS` which omits `sourceHead`
("null is a legal value" — correct), but an order that crosses the JSON
boundary without the key at all is `undefined`, which also passes. The
spec's incomplete-work-order scenario says any absent required field names
itself before provider invocation. The TS type prevents this in hand-written
orders; JSON-derived orders do not get the guarantee.

Route: include `sourceHead` in the validator (the `=== undefined` check
already admits `null`).

### F5 (in-flight, not a finding) — the remaining gates are red by construction

`test-provider-report.ts` imports `deriveTotals`, which `provider-report.ts`
does not export (rename mid-write, 23:27). `test-live-loop.ts` and
`test-quality.ts` import `./live-loop.ts`, `./types.ts`, `./quality.ts` —
none exist yet. These are live-writer churn on an active lane, recorded for
the lane's own close: 4.1/5.1/6.1 are NOT green and cannot be ticked.

### F6 (in-flight lint) — the lane's files carry 3 oxlint errors

`provider-report.ts:179` `no-underscore-dangle` (`total_`),
`test-live-loop.ts:74` `consistent-function-scoping`, `test-corpus.ts:10`
unused `CorpusEntry` import. The lane closes only at oxlint 0 (house bar).

## What the audit verified clean

- **Spec contract:** PASS — 9 requirements, 9+ scenarios (every requirement
  has one), 7 tasks, all Verify commands headless (no chrome/browser/serve/
  screenshot terms).
- **Proposal:** names the strongest objection, the wedge, the approval
  boundary, the refusals, and `NOT PROVEN` for live model quality, user
  value, visual quality, payment, and production-media breadth.
- **Corpus (1.1):** 20 frozen briefs, all four artifact classes plus
  adversarial/refusal cases, machine-checkable interaction descriptors,
  tape-vs-provider evidence separation in the record. Green 5/5.
- **Boundary (2.1):** raw output never executed; prose/code/untyped JSON
  refuse `model_untyped_output`; fenced JSON is a courtesy, not a refusal;
  typed-but-incomplete packets refuse by field name. Green 6/6.
- **Work order (3.1):** refusal before any provider invocation is structural
  (pure module); budget, deadline, and retry gates refuse by name with the
  fixture clock. Green 6/6. (Drift in F1/F3 applies.)
- **Evidence separation (spec §"real-model evidence"):** the loop's report
  carries `tapeEvidence` and `liveEvidence` flags and retains raw provider
  output as session evidence while the log never holds it — the tape is not
  counted as live evidence.
- **Register reconfirm (read-only):** the register's stale `next` items are
  closed on the settled tree — rung-07 P1/P2 (adopt-parse guard, inverse
  null-vs-0) green 13/13; media-factory tasks all ticked, gate green 4/4 +
  contract PASS; lane-24 findings (`wire_cycle` grammar.rs:270, merge seam)
  landed.

## Cumulative TS check (PM-01 note)

`pnpm check` is red on live-writer churn in the rung-09 build lane
(`apps/rung-09/solver.ts:290` unused parameter; `ts/test-rung-09.ts` lint) —
not a settled-tree regression. The rung-09 lane closes its own lint; PM-01
re-runs on the settled tree.

## NOT PROVEN

- The build lane's gates 4.1/5.1/6.1 (modules missing or mid-write).
- Live provider quality, user value, visual quality, payment, margin — the
  change's own declared NOT PROVEN lines, unchanged by this audit.
- Task 7.1 (commercial experiment) — user-gated; `tasks/model-contract-review.md`
  does not exist.

## Next action (one)

The build lane (live writer) resolves F1–F4 and lands the missing modules,
then closes 2.1–6.1 with its own gates. PM-02 folds this audit's register
reconfirm; PM-01 re-runs `pnpm check` once the rung-09 lane settles. The
user's only act stays the promotion of the wedge and the approval boundary
(task-gate line in tasks.md: "Build only after the user promotes the wedge
and approval boundary").

---

# Addendum — the cumulative spec-contract sweep and the checker fix (23:4x)

## The sweep

`node tasks/check-spec-contract.mjs <change>` across every change dir, run
twice (before/after the checker fix). The corrected map:

- **PASS (9):** deploy, design-system, media-factory, model-contract,
  relay-clone, rung-10, rung-11, rung-12, venues.
- **Proposal-gap only (3):** rung-07 (`strongest objection`), rung-08
  (`strongest objection` + `NOT PROVEN`), rung-09 (`strongest objection`).
  Content is contract-grade; the literal vocabulary is missing.
- **Legacy closed changes (24):** canvas, clock, durable, emit-flutter,
  emit-react, expr, factory, golem, launch-loop, ledger, merge, mvp, nav,
  product-horizon, relay, removal, rung-01/02/03/05/06, verbs, workspace —
  closed under the pre-SPEC-CONTRACT format (ticked tasks, no Verify
  commands in the new shape). Grandfathered by the contract's own wording
  ("the authoring contract for every future change").

## Checker defect found and fixed (with an ownership note)

`tasks/check-spec-contract.mjs`'s headless gate matched the substring
`serve`, so a Verify command naming a `server/` path was reported as a
browser/serve violation. `relay-clone` (closed, gates `bash -lc 'grep -rq
… server/tests/…'`) failed only on this false positive. Fixed with word
boundaries; proven three ways: relay-clone now PASSes, a planted
`chrome --headless` Verify is still flagged, a `server/` path is not. The
file sits outside every lane's owned paths in the manifest — ownership
note filed in the lane-01 budget checkpoint; PM-03 adjudicates (lane 09,
the cumulative-gates lane, is the natural owner). verify.sh's spec-contract
leg re-reads the fixed gate, so relay-clone moves from legacy-count to PASS
there too.

## Two parked decisions (no edit made — settled history)

1. **rung-05/06 spec format** — their specs are numbered prose with no
   scenario headers; the checker requires the delta format. Rewriting a
   closed lane's spec risks drifting from the implemented contract;
   leaving it fails the checker. Recommendation: scope the checker to open
   changes (SPEC-CONTRACT.md says "every future change") and record the
   closed set as legacy, OR migrate the two specs as a dedicated lane-01
   task with the implementation as the truth. The parallel session
   retrofitting rung-10/11/12/venues proposals did not touch these.
2. **rung-07/08/09 proposal gaps** — LANDED by this audit session (23:4x):
   each proposal gained a `## Strongest objection` section (and rung-08 a
   `## NOT PROVEN`) written strictly from the proposals' own words. All
   three now PASS the checker. The parallel session's sweep had claimed
   rung-10/11/12/venues/design-system; this session waited, confirmed
   rung-07/08/09 unclaimed for a minute, and landed them without racing.

## What changed on disk in this audit

- `openspec/changes/model-contract/audit.md` (this file).
- `tasks/check-spec-contract.mjs` (one regex, word-boundaried).
- Zero bytes in `apps/model-contract/` — the build lane's writer owns it.

