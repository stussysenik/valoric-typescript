# Sweep-14 — independent verification battery + coverage findings (2026-08-08 04:0x)

Spot session, user: "take a spot, continue until 150k worth of work; unit
tests + programmatic gates by me, visual verdicts yours".

## The collision (yielded lanes)

The user's own text-in-document lane was live the whole session:
`core/src/grammar.rs` + `core/src/wasm.rs`, `ts/adapters/{react,flutter,svelte,
vue}/emit.ts`, `markup/read.ts`, `verify.sh` (mtime 04:00:33, still moving),
workspace shell/statechart/gate, `ts/test-svelte-vue.ts` (03:54:51). Per T38
§1.3 I did not touch any of those files — zero product bytes written into the
writer's lanes; only this report is new. The cumulative `./verify.sh` was NOT
run (would race the live writer; the documented churn-measurement class).

## The battery — every cold suite re-run, numbers (all read-only)

- Workspace: 51/51 (10 suites incl. persist-seam + sync-adopt). The writer's
  new `test-hot-reload-gate.ts` + `test-measure-hot-reload.ts`: 10/10.
- Venue ladder: rung-13/14/15/16 = 41/41. Templates depth gate: leg.sh
  PROVED (11/11 green incl. the text row).
- Core TS: 94/94 (persist/launch/projects/rungs/publish/gl-rate/store);
  88/88 (convergence/relay/relay-clone/removal/motion/svelte-vue/factory/
  format-boundary/adversarial/isolation/e2e/mvp); 36/36 (stress/registry/
  resource/graph/text-emit/text-undo); 45/45 (test.ts + rung-03 +
  leg-coverage + inventory); launch 13/13.
- Apps: media-factory 11/11, model-contract 6 suites green, rung-06 11/11,
  rung-07 15/15, rung-10 11/11, rung-02/05/08/09/11/12 45/45. Builds
  rung-01/02/06/07 EXIT 0; legs rung-05/08/09/10/11/12 EXIT 0.
- Face: `curl http://localhost:5175/` = HTTP 200. openspec validate --all:
  38/38 PASS. Hot-reload measure (the writer's leg): 129 events / 44 ops,
  fold 0.6ms, render 0.6ms, solve 320px 0.5ms / 768px 8.3ms / 1440px 0.4ms,
  re-emit 0.7ms.

## FINDING 1 (closed live by the lane, verified) — svelte/vue dropped text

At 03:52 the registry contract (registry.ts:63/75 names svelte/vue as
implemented emitters "with the same per-path determinism as react and
flutter") did not hold for text: `textsOf` existed in react/flutter but the
svelte/vue emitters silently skipped `content:` nodes
(`if (!p.startsWith('content:')) continue;` at svelte/emit.ts:60) — a
data-loss shape (the sweep-7 FINDING-1 class in a different surface). I
probed it red (react rendered 'Hello World', svelte/vue emitted nothing) and
filed the finding in this report's first draft. The lane landed `textsOf` in
svelte/vue at 03:54:13/22 and the round-trip tests at 03:54:51 — re-verified
green: svelte/vue render text, `test-svelte-vue.ts` 9/9,
`test-text-emit.ts` 3/3, `test-text-materialize.ts` 3/3. CLOSED, not by me.

## FINDING 2 (ROUTED to PM-01, file untouched) — two workspace seam suites unwired

`ts/workspace/test-persist-seam.ts` and `ts/workspace/test-sync-adopt.ts` are
committed (961fd45), pass (in the 51/51), and guard the sweep-7/8 seam laws
(persist_failed named at the shell's settle points; adoption gates merged
bytes before any local write). `verify.sh` names neither: the workspace block
(386-398) runs timeline/play/commands/palette/scan/view-state/statechart/
hot-reload-gate/fit/gate only. The cumulative gate can go green while the
seam gates go red — the sweep-9 FINDING-3 class (a lane closed whose Verify
never runs). verify.sh is the writer's live lane (04:00:33); I did not add
the two `run` lines. PM-01 wires them or this sweep's next fold does, on a
settled tree.

## Transient ENOENT classified (not a defect)

One battery run hit `ENOENT core/src/analysis.rs` (a file that exists);
irreproducible on three re-runs (36/36). mtime forensics: the writer's
wasm-pack rebuild at 03:33:41/51 overlapped the first run — the documented
concurrent-rebuild race, not a product defect.

## Ownership note

- verify.sh (PM-01 path) carries the writer's live edits — untouched.
- Zero product bytes written by this session; only this report is new.

## NOT PROVEN (unchanged)

User verdicts on served faces, rung-04 patient, desktop E2E, DECIDE
promotions, live-model quality, margin, and the real-browser hot-reload
measure (the writer's leg prints numbers; a browser + eyes is the user's act).
