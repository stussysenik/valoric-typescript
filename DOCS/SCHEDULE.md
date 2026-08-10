# SCHEDULE — what to attack each day

Written 2026-08-10. This is the day-by-day execution plan. A fresh session reads
`tasks/state.json` (where the build stands) then picks up the next open day here.
Every day names one bounded work order, one gate, one commit — per CLAUDE.md §7/§16.

**The rule.** A date is a target; a gate is a condition. A date slips before a gate
does (ROADMAP). Nothing on a red cumulative gate ships. User-gated days (Face Law §9,
the patient, the commercial gate) are marked `USER` — an agent prepares the artifact
and stops; the user judges.

**Status legend.** `[gated]` = blocked by a failing verify.sh leg (fix in Phase 0
before anything else). `[user]` = needs a human act. `[agent]` = an agent can close it.

---

## PHASE 0 — GATE REPAIR (the blocker)

The cumulative gate is RED today: `./verify.sh` exits 1, **6 failing legs** / 128 PASS
(`/tmp/verify_out.log`, 2026-08-10 07:56). Nothing ships until these are green. This is
the only thing that matters until it is done.

| Day | Work | Gate | Leg |
|---|---|---|---|
| **D1** | Fix **mvp aspect law** — `ts/test-mvp.ts:230`: empty-path mock must be refused by the grammar (`actual: false, expected: true`). | `node --experimental-strip-types --test ts/test-mvp.ts` exit 0 | mvp: projects + aspect law |
| **D2** | ~~Fix **workspace persist seam**~~ — **GREEN (334e55e)**. The seam was already correct in `shell.ts:3610`; only the test asserted a single-quoted form that never existed. Did **not** cascade: hot-reload gate + mechanical gate are red on a `projection:unknown_code` refusal in `toApp.ts` (unrelated class); three-verb leg is green 32/32. | workspace suite exit 0 | Workspace test (persist seam) |
| **D3** | Fix **golem rate counting law** — `ts/test-gl-rate.ts:75` (`0 !== 2`). | `node --experimental-strip-types --test ts/test-gl-rate.ts` exit 0 | golem rate suite |
| **D4** | Fix **rung-06 multi-surface round trip** — `apps/rung-06/test.ts:151` (`actual: undefined`, expected fields). | rung-06 test exit 0 | rung 06 leg |
| **D5** | ~~Fix rung-08~~ — **GREEN (9/9, verified 2026-08-10).** The schedule's `true !== false` claim was stale; rung-08 passes. Collapse applied. | rung-08 test exit 0 | rung 08 legs |
| **D6** | **Cumulative re-measure.** Re-run `./verify.sh` on a gate-settled tree (§16). All legs green, no new regressions. | `./verify.sh` exit 0 | ALL |

**D1–D6 order note.** D2 (workspace persist) landed 334e55e and did **not**
cascade — the remaining red workspace legs (hot-reload gate, mechanical gate)
fail on a `projection:unknown_code` refusal in `toApp.ts`, a class the persist
fix does not touch. D5 (rung-08) was marked failing in this schedule but is
**GREEN (9/9)** — the `true !== false` claim was stale; collapsed. After each
fix: run the full `./verify.sh` before committing (T38 §1.3 — gates run only
on a gate-settled tree). If a day's fix lands and clears others, collapse the
schedule forward; do not pad.

**NOT user-gated.** All of Phase 0 is mechanical. An agent closes each day.

---

## PHASE 1 — MECHANICAL REMAINDER (incomplete openspec changes)

Sequenced by dependency. Each row is one change = one or more days. The "tasks" count
is unchecked boxes in `openspec/changes/<name>/tasks.md` (verified 2026-08-10).

| Day | Change | Remaining | Gate |
|---|---|---|---|
| **D7** | `workspace` | 1/43 (the last unchecked task) | change's Verify cmd |
| **D8** | `design-system` | 1/10 | change's Verify cmd |
| **D9** | `haxe-unification` | 4/5 mechanical (1.1–1.4 verified: inventory, ownership map, native slice probe, command/locator contract). 1.5 benchmark exists (`apps/direct-create/review-packet/`); its "record the user review packet" is a USER gate (Face Law §9). | `bash verify_command_contract.sh` + grep |
| **D10** | `jax-engine` | **5/5 — ALL GREEN** (verified 2026-08-10: backend 4/4, render 9/9, motion 6/6, layout 5/5; shell wires layout cmd + proposeLayout + springDamper + jitRenderScene). The "0 ticked" claim was stale; boxes ticked. Settle-feel REVIEW remains (Phase 3). | jax tests 24/24 + pnpm check |
| **D11–12** | `single-surface` | 2/9 | change's Verify cmd |
| **D13–14** | `treatment-workbench` | 1/5 | change's Verify cmd |
| **D15–16** | `breakterapy-store` | 1/8 | change's Verify cmd |
| **D17** | `text` | 0/0 — **write tasks.md** from the agreed spec (T39, text grammar refusals landed) before scheduling implementation days | spec contract PASS |

**Read before building each.** `openspec/changes/<name>/tasks.md` has the exact
unchecked boxes and per-task Verify commands. The agent closes one task, ticks the box,
runs the gate, commits per T45. Do not implement from memory.

---

## PHASE 2 — THE NEXT QUEUE (state.json `next[]`)

These are the user-promoted current direction. They depend on Phase 0 (green gate) and
the `jax-engine` (D10) being settled.

| Day | Work | Gate |
|---|---|---|
| **D21–23** | `generative-showcase` (T54) — real React app built THROUGH the pipeline (brief→IR→Haxe→React), mechanical reward + mandatory `userVerdict` slot. | `apps/showcase/verify-emit.sh` + `compare-runs.sh` exit 0 |
| **D24–26** | `code-editor` (T55) — textual projection of canonical App: parse/print round-trip, shared command-seam dispatch, parse-on-change diagnostics, editor↔canvas live parity. | `tests/editor/{round-trip,same-event,diagnostics,interact,parity}` exit 0 |

---

## PHASE 3 — REVIEW / USER GATES (agents prepare, humans judge)

These are `parked` sittings in state.json. An agent builds the artifact and **stops**;
the verdict is the user's. Schedule these when the mechanical work that feeds them is
green.

| Day | Gate | Who |
|---|---|---|
| **D10+** | **jax-engine settle-feel** — wire `releaseSettle` into `DirectDrag`/`Gesture` behind `hasAccelerator()` so the drag-throw is live; judge `velocityGain=8, ζ=0.8`. | USER (Face Law §9) |
| **D23+** | **generative-showcase face** — the served React surface. | USER |
| **D26+** | **code-editor face** — the served editor surface. | USER |
| **D27** | **rung-04 FIRST PATIENT** — named user runs the LAUNCH-01 value event (import→edit→publish) twice. Moves model-contract 7.1 from NOT PROVEN to measured. | USER |
| **D28** | **model-contract 7.1 economics** — price/provider-cost/margin, or an honest NOT PROVEN. | USER |
| **D29** | **LAUNCH-01 day pass** — live on Vercel. | USER |

---

## PHASE 4 — v1.0.0 FREEZE

The release that "finishes" the product per ROADMAP: format frozen, offline convergence
under a property test, five panels.

| Day | Work | Gate |
|---|---|---|
| **D30** | **Freeze discipline.** Add a standing leg to `verify.sh` that folds the oldest committed v0.1.0-era fixture on every run; record every canonical-format change from here as a FORMAT.md delta (append, never rewrite). | `./verify.sh` exit 0 with the freeze leg |
| **D31** | **Cumulative re-measure on a settled tree** — the full green that bounds the release. | `./verify.sh` exit 0, 0 FAIL |
| **D32** | **Release commit + DOCS/FORMAT.md freeze declaration.** | gate-settled, committed |

---

## PARKED / NOT ON THE CRITICAL PATH

These have tasks.md but are not on the v1.0.0 critical path. Do not schedule them
ahead of Phase 0–4 unless the user promotes them. If evidence contradicts this, update
this file, don't silently deprioritize.

- `generator-targets` (0/5), `launch-demo` (0/5), `launch-value-proof` (0/7),
  `long-horizon` (0/3), `representation-workbench` (0/5), `workspace-first-use` (0/6)
- `workbench-product-slice`, `full-stack-observability` — untracked swarm debris
  specs parked at `tasks/parked/openspec-debris/` (2026-08-10); referenced 15
  missing files, lacked the canonical `Status:` header, tripped spec-driven agents.
  Recoverable; not load-bearing.
- `harness-spot` slice, `haxe-unification` 1.4/1.5 (behind the freeze)

---

## HOW A FRESH SESSION USES THIS

1. Read `tasks/state.json` → confirm `next[]` still matches Phase 2 above.
2. Find the first day whose gate is not yet green. That is today's work.
3. Read `openspec/changes/<change>/tasks.md` for the exact unchecked task + Verify cmd.
4. Implement the smallest unit. Run the gate. Tick the box. Commit (T45).
5. Re-run `./verify.sh` on a gate-settled tree before claiming the day done.
6. Update this file: mark the day `[DONE: <commit>]`, advance the cursor.

**Nothing load-bearing lives in chat.** This file is the schedule. If it is wrong, fix
it here — do not re-derive the plan in conversation.
