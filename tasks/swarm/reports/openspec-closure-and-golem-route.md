# OpenSpec closure (38/38) and the rung-04 golem route gate

Date: 2026-08-08 03:4x. Unit tests + programmatic gates only; no browser,
screenshot, or visual review (the user's act). The tree carried a live writer
(PID 33019, server/text-tests/verify.sh churn) — all gates run here are on
settled or committed surfaces; nothing was run that races the writer.

## Claim

1. `openspec validate --all` is 38/38 for the first time — the two standing
   spec-only placeholders (rung-04, text) are contract-valid.
2. rung-04 task 2.1's verify ("the app can run locally without crashing") is
   now a durable unit gate, not a smoke.
3. The templates depth gate re-measures green with the call-sheet patient as
   the 5th template (10/10, leg PROVED).

## Change

- `openspec/changes/text/specs/text/spec.md`: two requirement bodies carried
  no SHALL/MUST on their first line (the validator reads the first substantial
  line after the header). "rich text is refused in v1" and "editing text is
  one remove + one add, and undo restores it" rephrased so the obligation
  lands on that line. Nothing else touched.
- `openspec/changes/rung-04/specs/call-sheet/spec.md`: reshaped from prose
  into delta form (## ADDED Requirements, 3 requirements with scenarios)
  grounded in the implemented bytes: the sheet root + Header/Schedule/Cast/
  Departments/Footer sections with escaped `content:` text nodes (templates/
  call-sheet/document.ts), the registry resolution (templates/registry.ts
  `byId('call-sheet')`), and the golem canonicalization (ts/golem/index.ts
  `canonicalPrompt` — call-sheet intent AND production/film/shoot signal →
  canonical prompt; anything else passes through). The original seven
  sections' content survives as Authority/Objective/Canonical state/NOT
  PROVEN.
- `ts/test-golem-route.ts` (new): 3 tests — a production call-sheet prompt
  routes to the patient (op `fwd` carries `sheet` + `meta/template/call-sheet`),
  an unrelated tape prompt passes through unrerouted (its own state survives,
  no sheet leak), and a prompt with no tape entry refuses by name
  (`No mock response recorded for prompt:`), never a raw crash. 3/3 green.

## Verified (all on committed or settled surfaces)

- `openspec validate --all`: 38 passed, 0 failed.
- `node --experimental-strip-types --test ts/test-golem-route.ts`: 3/3.
- `bash templates/leg.sh`: PROVED — depth gate 10/10 incl. the call-sheet
  patient (fold-valid, meta/version + meta/template/call-sheet {rung:4},
  >= 4 components, byte-deterministic re-emit).
- `npx tsc --noEmit` + `npx oxlint`: exit 0 tree-wide (incl. the live
  writer's in-flight files).
- next[1] residual confirmed: templates/leg.sh wired once (verify.sh:326),
  venue 13-16 legs each once (278/289/301/314), `bash -n verify.sh` OK,
  tests/leg-coverage.ts 10 wired / 0 unwired.

## Yielded / not raced

- The writer's in-flight files (server/src/lib.rs + store.rs, server/tests
  merge-gate + relay, core/tests/text_grammar.rs, ts/adapters/markup/
  test-text-import.ts, ts/test-text-emit.ts, verify.sh, core/examples/,
  ts/measure-hot-reload.ts): zero bytes of mine; their text-change Verify
  gates (cargo text_grammar/text_merge, the ts text suites) are their lane to
  close or the next sweep's.
- The cumulative `./verify.sh` run stays PM-01's act on a genuinely settled
  tree (writer live all session).
- rung-04 tasks.md ticks stay the patient lane's (user's) act.

## NOT PROVEN

- Every visual rendering of the call sheet or any template (Face Law — the
  user's verdict).
- The rung-04 tasks' own Verify lines executed end-to-end by the lane
  (template build + golem route verified here mechanically; the user's
  browser run is their act).
- `./verify.sh` cumulative re-measure (tree not settled at fold time).
