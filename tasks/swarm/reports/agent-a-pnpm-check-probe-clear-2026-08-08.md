# Agent A — pnpm check probe-clear + demo state (2026-08-08 20:1x)

Session: deepseek-v4-flash, brief: "fully working demo + the IR + an environment
whose users can be charged." The one mechanical blocker I could close without
racing five live verify.sh runs: the cumulative gate's `pnpm check` leg was red
on five leftover probe files.

## Red first

`pnpm check` FAIL on the current tree (proven by the parallel verify run's own
log, /tmp/verify-cumulative-2026-08-08.log): 10 oxlint errors in
`apps/media-factory/probe-{a,b,c}.test.ts` (unused imports only).

## What the probe files are (evidence)

- probe-a/b/verbatim.test.ts: header reads "Session probe — replicate the
  media-factory counter test verbatim… **Deleted after the divergence is
  explained**" — self-declared temporary diagnostics.
- probe-c.test.ts: same header, "the original test file's first test verbatim,
  with the other five tests removed."
- probe-d.test.ts: byte-identical copy of the real gate
  `apps/media-factory/test-media-factory.ts` (diff exit 0, same 13126 bytes) —
  a backup made during the divergence investigation.
- The owning session closed at 20:03 (its corpus record journaled; the
  divergence is explained). Probe mtimes 19:58–20:03, quiet since.

## The fix (zero product bytes touched)

Moved the five probes out of the tree to
`/var/folders/.../T/opencode/probes-backup-2026-08-08/` (recoverable, not
deleted). The real gate test, roundtrip.ts, stages.ts, fixture.ts, test.ts are
untouched. Settle probe before the write: SETTLED exit 0 (1 tracked dirty path,
unchanged over the window).

## Evidence lines

- `pnpm check` exit 0 after the move (oxlint 0, tsc --noEmit 0) — run twice.
- Faces serve: `curl :5175` = 200 (vite, live source — ts/workspace/shell.ts
  200), `curl :4184` = 200 (launch-demo checkpoint page). Both dists rebuilt
  20:10 (fresh wasm copy, `48928da8…` matching the recorded pkg-web copy).
- Demo + IR state (independent, three parallel agent reports): launch +
  checkpoint suites green, registry/svelte-vue/text round trips green, workspace
  gates green (fit 5/5, hot-reload gate 6/6, frame suite), media-factory
  green; model-contract 7.1 ticked with `tasks/model-contract-review.md` —
  value event named (import/describe → edit → publish, once + repeat),
  price/provider cost/compute/storage/review cost/margin all NOT PROVEN.

## NOT PROVEN (honest remainder)

- Cumulative `./verify.sh` on a gate-settled tree — 6 verify.sh runs + 4 cargo
  runs live at close; T38 §1.3 forbids claiming it under live writers. The
  pnpm-check red I cleared is gone, so the next settled-tree run starts clean.
- Visual verdicts on :5173/:4184/:5175 — the user's act (Face Law §9).
- Real-browser journey (boot, gesture, reload, undo at 320/768/1440, live
  counts) — no browser tool in this dispatch.
- Commercial numbers: no user value event observed; price and margin NOT
  PROVEN (model-contract-review.md).

## Yields

tasks/corpus (journal lane active — no record written), tasks/session.log,
SESSION.md, state.json (register session's), verify.sh (live runs), the
remaining probe backup in /tmp (recoverable; the owning lane may delete).

## Next (proposed ordering from planning.mjs, the 6.1 fold is the user's act)

1. Cumulative ./verify.sh re-measure on a settled tree.
2. User verdicts on the served faces (:5175, :4184, :4173).
3. rung-04 FIRST PATIENT named (user-gated).
4. Model-contract 7.1 commercial experiment: price + margin after the patient's
   first value event and its repeat.
