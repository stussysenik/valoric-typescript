# Agent A — live-model wire refusal: acquire gate + replay boundary — 2026-08-08 20:1x

Session brief (user): continue toward the fully working demo, the IR, and an
environment whose users can be charged. Slice: close the live-model defect
class the 19:5x probes exposed — a live proposal the grammar refuses must
refuse by name and zero bytes, never crash the checkpoint.

## The divergence the probes explained (then cleared)

The media-factory probes (`probe-a/b/c/verbatim`, written 19:58-20:01, all RED)
replicated the counter round trip verbatim yet failed with an uncaught
`RefusalError: wire:button.pressed->expr/call/inc: malformed_wire` thrown from
`HistoryEngine.commit` (binding.ts:185). Root cause, proven by inspection:

1. `.env.local` carries live keys (`MODAL_PROXY_TOKEN`, `CEREBRAS_API_KEY`).
2. `ts/golem/index.ts` `isTestProcess()` only excludes main modules whose
   basename starts with "test" — the `probe-*` names bypass it, so `propose()`
   called the LIVE model instead of the tape.
3. The live model returned a document violating the wire law — target
   `expr/call/inc` has no dotted field, and expr nodes cannot be wire endpoints
   (grammar.rs validate_wires, orphan_wire class) — a `malformed_wire` refusal.

The probes' own headers contract: "Deleted after the divergence is explained."
The parallel probe-clear session deleted all four; this report records the
explanation so the close is durable.

## The defect chain (live path)

1. `propose()` (live) returns a non-conforming op.
2. `ts/launch.ts` acquire journaled it unconditionally — acquire claimed PROVEN.
3. fold refused (named), but the malformed gesture stayed in the log.
4. publish packed the malformed log (no fold-validity gate).
5. `apps/launch-demo/runtime.ts` replay loop `engine.commit()` THREW uncaught —
   breaching the checkpoint's own contract ("the checkpoint never throws",
   runtime.ts §57) and crashing `runCheckpoint` + every consumer.

## The fix (red-first, 4 new tests then green)

- **Root — acquire gate (sweep-13 FINDING-1 class):** `validateProposalOp(op)`
  (ts/launch.ts, exported) = `validateOpAgainstState({}, op)`; acquire validates
  BEFORE journalGesture — a non-conforming proposal refuses by name, zero bytes,
  the log never carries the malformed gesture. Catches both `malformed_wire`
  (format) and `orphan_wire` (endpoints) — the op gate validates the applied
  result state (grammar.rs validate_op_against_state).
- **Belt — replay boundary (runtime.ts):** `replayLog(log)` extracted and
  exported; the coalesce→commit loop is wrapped with `refusalFromThrown` —
  a malformed journal surfaces as a named refusal with zero history rows,
  never a throw. runCheckpoint reports the refusal on a synthetic acquire
  step, keeps the log as the honest record, and proves nothing about
  determinism. `ReplayResult` carries the engine (caller owns lifecycle).

## Tests (ts/test-launch-checkpoint.ts, +4, 8/8)

- replay never throws: malformed wire journal → `malformed_wire` by name, no
  branch/head (RED: threw at commit).
- replay refuses `orphan_wire` by name for well-formed wires to missing nodes.
- replay of a valid journal proves — the belt never false-refuses (my first
  draft journal mis-spelled nodes as `a.x` instead of `a {x:0}` — the fold keys
  nodes by full path, so the belt correctly refused; the test was corrected,
  the belt proven right).
- acquire gate: malformed wire op → `malformed_wire`; orphan wire op →
  `orphan_wire`; conforming counter op → null.

## Gates

- ts/test-launch-checkpoint.ts 8/8 (twice), media-factory 12/12
  (test-media-factory + test), ts/test-launch + test-golem-route + apps/rung-10
  23/23 — 43/43 across the launch/journey consumers, zero fails.
- oxlint 0 on the four touched files; tsc --noEmit clean on my paths.
- Tree-wide pnpm check NOT run (live writers: templates-six session + register;
  T38 §1.3). Cumulative ./verify.sh NOT run — same reason; a fresh single
  runner re-closes on a settled tree.

## Live-path proof (post-fix, real API call)

The counter brief against the LIVE model (the exact class the probes exposed):
terminal refusal `{"rule":"malformed_wire","path":"wire:button.pressed->expr/call/inc"}`
with every stage row refused (chat:refused ... reopen:refused) — a complete
typed report, zero bytes, no throw. Pre-fix the same call threw an uncaught
RefusalError from the replay loop. The model still emits the non-conforming
wire (its prompt could be tightened later — unverifiable deterministically,
recorded NOT PROVEN); the ENGINE now refuses by name by construction.

## Collision discipline

- My files (ts/launch.ts, apps/launch-demo/runtime.ts, ts/test-launch-checkpoint.ts)
  were untouched by the parallel sessions (git status M-only, verified before
  commit). Zero bytes in templates/**, state.json, session.log, SESSION.json
  (register's), tasks.md (sessions').
- The probes' deletion + model-contract 7.1 close + rules close + six-template
  landing are other sessions' work; this report touches none of it.

NOT PROVEN: cumulative gate on a settled tree, the live model's next output
(one retry of the counter brief will re-prove or refuse by name — the crash
class is closed either way), user verdicts, rung-04 patient. Committed per T45
(finished work); the remote push stays the user's act.
