# Agentic-loop verify + live-writer yield — 2026-08-08 20:0x

Session: deepseek-v4-flash, user brief "continue toward the fully working demo,
the IR, and an environment whose users can be charged".

## Verified green (read-only, before the writer went live)

Tree was probed CLEAN at session start (settle-probe exit 3, zero dirt).

1. **agentic-loop change is mechanically closed.** All gates exit 0 on the
   current tree:
   - 1.1 proposal greps (loop_unmechanized, userVerdict, NOT PROVEN): PASS
   - 1.2 spec round-trip/Refusal greps (4 lane specs): PASS
   - suites: corpus-journal 8/8, lessons-delta 8/8, dogfood-rollout 8/8,
     planning-policy 9/9 — all green on this tree
   - greps 2.3/3.3/4.3/5.3 (refusal names + tokens): PASS
   - `pnpm check` exit 0 (oxlint + tsc --noEmit) — the known edit-wave scratch
     reds are gone; tree-wide typecheck is zero
2. **The corpus flywheel is built and read.** 10 records (2 reveals + 7 dogfood
   rollouts + 1 artifact), all parseable by `readCorpus`; lessons delta prints
   zero refusal classes, 7 pending verdicts, reveals per mechanism {brief: 1};
   planning proposal printed `proposed` (chain: cumulative re-measure,
   model-contract 7.1, rung-04 patient, launch day pass, dock gate trend).
   The proposal's fold into state.json `next[]` is the user-confirmed register
   act (task 6.1) — the writer's session is folding the register now.
3. **Roadmap cross-check:** v0.4 "IR is document data" PARTIAL → rules closed
   since the re-baseline (layout rules + motion curves as expr trees, solver
   + curves readers); v0.7 golem rate suite wired; the remaining open units
   are the user gates (7.1 commercial, rung-04 patient, face verdicts) and
   the cumulative re-measure.

## Collision record (the night-loop/YIELD class, per T38 §1.3 + §16)

At 19:54-19:56 the change's own closing session committed the agentic-loop
ticks (e25918e) and the dogfood corpus records (76963ed) — the exact close I
was about to make. My audit had already re-verified those gates independently;
the ticks landed identically. After that, the register session went live on
`tasks/state.json`, `tasks/session.log`, `tasks/SESSION.json`,
`openspec/changes/model-contract/tasks.md` (7.1!) and created
`tasks/model-contract-review.md` — the commercial-experiment deliverable the
user's goal names. Probe sequence: CLEAN → LIVE_WRITER (dirty set moved across
two 20s windows). I wrote zero product bytes; my one corpus reveal record
(future-dated timestamp, duplicating the writer's close reveal) was deleted on
sight — the corpus is the journal lane's alone.

## Yields and handoff

- **Not folded by me:** state.json, session.log, SESSION.json — the register
  session owns them and is mid-fold. Its fold will carry the 6.1 record.
- **Not run:** cumulative ./verify.sh — forbidden under LIVE_WRITER (T38
  §1.3); the tree was clean long enough to audit but not to run the full
  battery. A fresh single-runner run on a settled tree re-closes it.
- **Next (evidence-driven, printed `proposed` by planning.mjs):** 1) cumulative
  verify.sh re-measure on a settled tree; 2) model-contract 7.1 close — the
  writer's review doc; 3) rung-04 patient (user-gated, Tue Aug 11); 4) launch
  day pass live on Vercel (user-gated deploy).
- **User's acts:** confirm the planning ordering (then the register folds
  next[]), judge the served faces, name the first patient.

NOT PROVEN: cumulative gate on the settled tree after this fold, the 7.1
commercial numbers until the writer's review lands, user verdicts.
