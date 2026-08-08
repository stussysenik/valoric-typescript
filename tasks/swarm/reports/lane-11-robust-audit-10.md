# Robust audit (lane 11 spot session) — sweep 10: the model-contract loop seam's crash class, and the sweep-9 route taken

Read-only + red-first closure sweep per CLAUDE.md §13. Trigger: sweep-8's
FINDING 3 (provider-io decision, parked) + the audit-8 NOT-AUDITED list
(model-contract packet/work-order/corpus/refusals/tape + rung-11 read at
seam level only) + sweep-9's lane-02 route recommendation (the adversarial
budget flake). Failure classes: unnamed throws escaping named seams
(BREACH-3), rule-name drift (FINDING-2), fabricated rule names, silently
never-firing gates, doc comments that overclaim, and the persist seam
(sweep-7's `persist_failed` class).

## CHECKED CLEAN (line-by-line, this sweep)

- `apps/model-contract/packet.ts` — validation derived at the boundary;
  `validateOperations` pushes every refusal (the invariant the loop's
  fallback relies on); no raw throws.
- `apps/model-contract/work-order.ts` — pure gates, budget/deadline/boundary
  all named; `recommendNextAction` returns exactly one string.
- `apps/model-contract/corpus.ts` — see FINDING 4 (closed).
- `apps/model-contract/refusals.ts` — one source of truth; every name pinned
  by test.
- `apps/model-contract/tape.ts` — the offline fixture; stage-order refusal
  by name; module-scope `await initWasm()` idempotent.
- `apps/model-contract/provider.ts` + `boundary.ts` — the single parse seam;
  `model_untyped_output` by name; raw output never executed.
- `apps/model-contract/quality.ts` — audit-8's `publishRefusalRule` holds
  (seam names pass, everything else `publish_refused`); verified by
  test-quality.
- `apps/rung-11/{suite,document,runtime,review,eval}.ts` + `main.tsx` —
  typed boundaries; rule indexes registered (`token_color` = index 4 in
  `RULES`); findings deterministic; no new defects.
- `apps/rung-10/build-dist.ts` — build-script boundary; `Error` on a pack
  refusal is a script exit, not a seam.

## FINDING 1 (P2) — CLOSED: provider-io failure escapes the loop as an unhandled rejection (sweep-8 FINDING 3, decided by naming)

`apps/model-contract/live-loop.ts` rethrew every non-RefusalError from the
provider (`throw err` at the session seam and the preflight seam): a
provider that REJECTS (network outage, upstream 500) rejected
`runModelLoop` as an unhandled rejection — the return-to-review packet never
reaches the user, and the repair budget could never be spent on it anyway
(repair is for document failures). The model-contract spec's own
"provider evaluation" scenario already distinguishes "provider failures" as
a report category, so the contract was missing the name, not the category.

**Fix:** `provider_down` at `provider` on both seams; the message is
recorded in the refusal's reason, never as the rule; the run stops with the
accepted prefix intact and zero bytes after the failure; the next action
reads "retry the run when the provider is back" — the repair budget never
spends on a provider failure. Red-first: three new tests in
test-live-loop.ts (a rejecting provider, a thrown non-Error string, a
preflight rejection with the accepted prefix intact) — all failed red
before the fix (unhandled rejections), all green after. refusals.ts +
MODEL_REFUSALS + the work-order pin test carry the name.

## FINDING 2 (P2) — CLOSED: the FINDING-2 class at the preflight pack catch (audit-8 fixed quality.ts; the loop's second site stayed raw)

`live-loop.ts:342` mapped `err.message` to the refusal rule directly —
the exact drift audit-8 closed at quality.ts with `publishRefusalRule`. It
passed only because the pack seam's Error messages ARE the stable names; an
internal error (a TypeError in the wasm/TS seam) would leak its raw message
as a fake rule.

**Fix:** the loop's pack catch now maps through the shared
`publishRefusalRule` (imported from quality.ts). Grep-pinned by a red-first
test (the tree's enforcement style, test-sync-adopt precedent): the test
fails unless `publishRefusalRule(` appears in live-loop.ts.

## FINDING 3 (P3) — CLOSED: a fabricated rule name (`invalid_op`) in the loop's gate fallback

`live-loop.ts:203` fell back to `{ rule: 'invalid_op', path: packet.id }`
when an invalid packet carried no refusals. Unreachable today (the boundary
derives validation, so `valid=false` implies a non-empty refusal list) but
the fallback invented a name outside refusals.ts — the FINDING-2 class.
**Fix:** the fallback names `model_untyped_output` (the registered
shape-violation rule). Negative grep-pin: the red-first test fails if
`'invalid_op'` reappears.

## FINDING 4 (P2) — CLOSED: the persist seam at the loop's final store write (sweep-7 class, third site)

`live-loop.ts:353` awaited `store.write` bare: a rejected write (disk full,
quota, io failure) rejected `runModelLoop` — the report was lost as an
unhandled rejection. Sweep-7 closed the same class at rung-07 and the shell
with `persist_failed` (in-memory authoritative, store keeps the last
settled snapshot, retry at the next settle point).

**Fix:** the write is wrapped; a rejection records
`persist_failed` at `log` with the message in the reason, pushes the
unresolved + evidence lines, and the report returns with the log
authoritative. `recommendNextAction` gained the branch: "stop:
persist_failed — the store rejected the write; the log is in this report,
retry at the next settle point". Red-first: a rejecting store test —
failed red (unhandled rejection), green after; the store's snapshot stays
untouched.

## FINDING 5 (P3) — CLOSED: a non-numeric deadline silently never fired

`deadlinePassed` did `Number(deadlineOrWake)`; a non-numeric string (a
date, a typo) became NaN and the gate never refused — a masked config
error. **Fix:** `validateWorkOrder` refuses a non-empty, non-numeric (or
negative) `deadlineOrWake` as `model_work_order_invalid` at
`workOrder.deadlineOrWake`; `''` and `'0'` stay legal no-deadline values.
Red-first: four invalid spellings red before, green after; the legal values
pinned.

## FINDING 6 (P3) — CLOSED: the corpus loader's "fails loudly" was a sentence

`loadCorpus` did `JSON.parse(...) as MediaCorpus` — only JSON-syntax errors
failed loudly; a well-formed JSON with a drifted shape loaded silently into
undefined fields, contradicting the doc comment. **Fix:**
`loadCorpusFrom(text)` validates the shape constructively at the load
boundary (version, categories, every brief's required fields, the
interaction descriptor) and throws naming the broken field; `loadCorpus`
delegates. Red-first: four malformed shapes + one valid shape.

## Gate (this sweep)

`node --experimental-strip-types --test apps/model-contract/test-*.ts`
47/47 (39 pre-existing + 8 new red-first). `cargo test -p valoric-core
--test adversarial adversarial_corpus_terminates_with_named_results` green
(4.3s this run under the wave's builds; budget now 15s). Spec contract PASS
on the six closed lanes. Swarm board PASS. My files tsc-clean and
oxlint-clean (the tree's remaining tsc reds are the live rung-13 templates
lane's, untouched).

## NOT PROVEN / NOT AUDITED (honest remainder)

- `ts/canvas/binding.ts`, `ts/canvas/app.ts`, `ts/golem/index.ts` —
  live-writer files at audit time (mtimes 01:02-03), yielded; NOT AUDITED.
- `apps/rung-10/runtime.ts` dead line (`const doc = buildLandingDocument();
  void doc;`) — P3 found, NOT fixed: the wave rewrote pack.ts/test.ts
  mid-session; left to the lane.
- The cumulative `./verify.sh` — NOT run this session (the wave owns every
  open lane); the register's next item stays the settled-tree re-measure,
  now on the de-rated budget.
- Model-contract task 7.1 (the commercial experiment) stays the user gate.

## Files touched by this sweep

`apps/model-contract/{refusals,work-order,live-loop,corpus}.ts`,
`apps/model-contract/test-{live-loop,work-order,corpus}.ts`,
`core/tests/adversarial.rs` (the sweep-9 route), this report, the register
fold (tasks/state.json, tasks/SESSION.md, tasks/session.log). Ownership
notes: apps/** is lane 05's path, core/** is lane 02's — routed-FINDING
precedent (audit-8 closed the same paths the same way; lane records or
reverts).
