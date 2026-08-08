# agent-a-slice4-demo-ir-battery-2026-08-08

**Slices:** 1 (loop closure), 2 (model-contract 7.1 + rung-04 ticks), 3 (read-series 12/12 corroboration), 4 (this)

## Mandate
Demo + IR + a chargeable environment. Evidence only; zero writes to army-live paths.

## Battery on cold paths (node-only, no cargo)

| Suite | Files | Result |
|---|---|---|
| svelte/vue import lanes | `ts/test-svelte-vue.ts` | pass 0 fail, 468ms |
| frame falsifier | `ts/test-frame.ts` | pass 0 fail, 864ms |
| fit battery | `ts/workspace/test-fit.ts` | pass 0 fail, 13ms |
| hot-reload gate | `ts/workspace/test-hot-reload-gate.ts` | pass 0 fail, 235ms |

All four touched last at 01:02–03:54 — cold relative to army activity (20:19–20:23). No writes made.

## Faces (served live)

| Face | URL | Result |
|---|---|---|
| launch app | `http://localhost:4173/` | 200, title "Valoric — Media Factory" |
| checkpoint demo | `http://localhost:4184/` | 200, `id="root"` |
| workspace | `http://[::1]:5175/` | 200, ids wb/workspace/rail (IPv6-only) |

## Runners / gate state

- verify.sh runners: drained (none live as of 8:26PM).
- cargo test runners: STILL LIVE — 8:21PM (`--workspace --exclude valoric-relay`) and 8:25–8:26PM spawns. Cumulative gate remains BLOCKED per T38 §1.3 until last runner exits + CLEAN probe.
- Disk: 874Gi/926Gi, 8.5Gi free (was 7.3Gi/304Mi at the 20:13 near-OOM reveal). Space trended UP after runs drained.

## Army live paths (yielded — untouched)

`apps/launch-demo/runtime.ts`, `ts/test-launch-checkpoint.ts`, `ts/launch.ts`, `templates/registry.ts`, `templates/test.ts`, `apps/rung-06/emitted/*`, `tasks/corpus/`, `tasks/SESSION.md`, `tasks/state.json`.

## NOT PROVEN (honest)

- Dock gate trend row (dock 0/0/2 pending dogfood-006/007) — moves on next dogfood pass or user verdicts; dogfood pass would race live registry lane → deferred.
- Cumulative gate on settled tree — cargo still running.
- Real-browser hot-reload run (320/768/1440) — user-gated.
- Chargeable-value event — requires a named user.

## Handoff
Next open row in `next[]`: **dock gate trend** (awaiting dogfood pass after templates lane settles, or user verdicts). Cumulative re-measure is the user's act or a settled night rail.
