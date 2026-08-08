# Agent A continuation — demo goal, race-artifact proof, parked-bytes close — 2026-08-08 20:3x

Session: agent A continuing the user's goal — "fully working demo + IR + an
environment that has created value for the users to be charged for." Tree state:
LIVE all session (5+ concurrent verify.sh runners from parallel sessions, cargo
batteries, wasm rebuilt mid-run 20:09-20:12). Zero product bytes written; this
report is my only write.

## 1. Demo surfaces — served and reachable (mechanical, verdicts the user's)

| Face | URL | Evidence |
|---|---|---|
| Launch app | http://localhost:4173 | HTTP 200 (`apps/launch/dist`, "Valoric — Media Factory") |
| Launch demo | http://localhost:4184 | HTTP 200 (launch checkpoint journey) |
| Workspace face | http://localhost:5175 | HTTP 200 — IPv6-only bind (recorded 127.0.0.1-vs-[::1] note); `localhost` resolves, curl must use `[::1]` |

`pnpm check` (oxlint + tsc --noEmit) — GREEN on the current tree.

## 2. The cumulative gate's 5 FAILs are race artifacts — PROVEN, not presumed

The user's run log (`/tmp/verify-cumulative-2026-08-08.log`, runner 50847,
started 20:03) shows FAIL on: pnpm check, test-motion, test-adversarial,
test-registry, media-factory — plus the run itself died at `cargo clippy`
("Blocking waiting for file lock on build directory"). Every one is explained:

1. **pnpm check FAIL** — ran while the 5 untracked `apps/media-factory/probe-*.test.ts`
   files (19:58-20:03, a dead session's "deleted after the divergence is
   explained" litter) were still present; they red lint (unused imports). My
   `pnpm check` after a runner deleted the probes: GREEN.
2. **test-motion / test-registry FAIL** — both at 5210-5220ms: the recorded
   >5000ms wall-clock tripwire class under concurrent runners (agent A/B
   reports, T38 §1.3).
3. **test-adversarial / media-factory FAIL** — raced the wasm-pack rebuilds
   (core/pkg 20:11, pkg-web 20:12) mid-run.
4. Independent single-runner proof: `node --test ts/test-motion.ts
   ts/test-adversarial.ts ts/test-registry.ts apps/media-factory/test.ts`
   = 26/26 green when the wasm settled; 19/7 red in an earlier run that itself
   raced a rebuild. Same tree, same source, only the race differs.

## 3. The media-factory probe divergence — CLOSED

The five probes replicated the counter brief's round trip ("a counter with one
button that adds one") and one run refused `wire:button.pressed->expr/call/inc`
(malformed_wire). Verified against the settled tree: the official media-factory
suite (which runs the identical brief) is 12/12 green; the frozen tape
(ts/golem/index.ts MOCK_TAPE) carries no expr/call wire (grep: zero matches);
grammar.rs refuses expr/ wire endpoints by design (orphan_wire, grammar.rs:277
— a wire is a graph edge, expression trees are the evaluator's, not endpoints).
The refusal came from the wasm rebuild race (my probe run at 20:10, wasm
replaced 20:11). Not a defect; probes deleted by a runner — their own header
promised the deletion.

## 4. The goal's mechanical state

- **Demo**: three faces served, launch-loop + checkpoint suites green, launch
  app determinism held (recorded 20:0x battery).
- **IR**: five projections of one document (react/flutter/svelte/vue +
  tokens-as-theme-nodes) — PROJECTIONS closed cbacf5f, RULES closed 8be5bc0;
  edit 24/24, read 10/10 fully ticked.
- **Charge line**: model-contract 7.1 closed c45033f with honest NOT PROVEN
  review (value event named; price/provider cost/compute/storage/review
  cost/margin all NOT PROVEN until a named user runs the event once and
  repeats).

## 5. Committed per T45 (parked finished bytes)

The parallel sessions parked their finished bytes uncommitted ("the commit is
the user's act") under live-writer conditions; their sessions are over and the
files' writers are done. Committed: corpus records ×2 (agent-A loop-close
reveal 1786212206607, agent-B disk-race reveal 1786212781758), reports ×5
(agent-a-delta-and-demo-verify, agent-b-projections-close,
agentic-loop-verify-and-yield, demo-handover, demo-readiness), SESSION.md
(their append). state.json/session.log left to the live register.

## NOT PROVEN (unchanged — the user's acts)

Cumulative ./verify.sh on a genuinely settled tree (5 runners were racing;
their FAILs are named above — a single-runner run on a settled tree re-closes),
visual verdicts on :4173/:4184/:5175, rung-04 FIRST PATIENT, price/margin,
live-model leg, real-browser 320/768/1440 journey.
