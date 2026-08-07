# Robust audit (lane 25) — second sweep: newest surfaces

Read-only sweep per CLAUDE.md §13 across the surfaces written after the
first audit pass (launch workbench, rungs 05-07, workspace shell, design
seam, relay client). Three failure classes: unhandled states, unnamed
refusals, offline-first breaks. One real finding, routed to lane 01.

## FINDING 1 (P1) — the workspace shell's sync adopts refused bytes silently

`ts/workspace/shell.ts:2336-2343` (`syncWithRelay`), the user's primary
surface:

```ts
const merged = await syncProject(fetchCall(), currentProject.id, local);
const readout = describeMerge(local, merged);
if (readout.remoteCount > 0) {
  await saveDocument(io, merged);          // refused bytes hit the store
  ...
  replayLog(merged, log);
  rebuildDag(log, hist);                   // refusal return DISCARDED
```

Three law breaches in one boundary:

1. **Validation happens after the write.** `saveDocument` persists the
   merged bytes before any grammar gate. A canonical-but-grammar-refused
   merged log (exactly the rung-07 spec §4 hazard — "a sync adopting bytes
   the grammar refuses → `replay refused <rule>: <path>`") reaches the
   store.
2. **The refusal is discarded.** `rebuildDag` returns `Refusal | null`
   (ts/persist.ts:131) and the sync path drops it. The boot path in the
   same file does it right (`bootRefusal = rebuildDag(log, hist)` at
   :1826). The sync path reports `synced · N merged from relay` over a
   refused document — an unnamed refusal AND a false success line.
3. **The catch-all names nothing.** `syncLine = err instanceof RelayError
   ? err.refusal : 'sync failed'` — a corrupt merged line (replayLog's
   RefusalError) or any non-RelayError surfaces as the unnamed string
   `sync failed`, zero bytes diagnostic.

Contrast: lane 08's rung-07 runtime (apps/rung-07/runtime.ts) implements
the spec's rule — merged bytes pass the grammar gate before any local byte
changes, refusal named, log byte-neutral (its 11/11 test asserts
`missing_motion_fields` refused with zero bytes). The shell predates that
spec and does not apply it.

**Route (PM-03):** lane 01 owns `ts/workspace/**`. The fix is contained:
run the adoption on a scratch engine first (`replayLog(merged, scratch);
const refusal = rebuildDag(scratch, hist)`), and only when `refusal ===
null` swap the engine and call `saveDocument`. The named refusal lands in
the sync line; the local store never sees the refused bytes. ~15 LOC,
red-first with a poisoned-relay test mirroring rung-07's.

## Cleared candidates (evidence, no action)

- `apps/rung-05/main.tsx:35` `throw new Error('fetch failed')` — display
  only; the runtime seam names it `rung05_fetch_failed` (apps/rung-05/
  runtime.ts:213-214) with zero bytes before it ever surfaces.
- `apps/rung-06/svelte-host.html` / `vue-host.html` `throw new Error(
  'HTTP ${res.status}')` — source-display hosts, no document boundary
  crossed; a failed fetch renders "failed to load the emitted svelte
  tree: …" in the host. Display-only, per the change's own design note.
- No TODO/FIXME/placeholder scaffolding in any newest-surface non-test
  file; no module-scope storage access in launch-demo, rung-07, or the
  design seam; rung-07's device panels keep isolated localStorage keys
  (per-device isolation holds).
- `apps/rung-07/runtime.ts` boot + sync refusals are named (live lane-08
  file; audit only, zero bytes written — its mid-flight state is the
  builder's).
- `ts/workspace/shell.ts:1648/1684` (propose/accept error paths) render
  named refusals via `RefusalError`/`validateOpAgainstState` before
  display; `:1828` (load) refuses by name per FORMAT §1. Sound.

## Extended sweep (server crate, shared seams, design) — clean, two LOW notes

- `server/src/store.rs` unwraps are all inside the test module (panics are
  the assertion); `store.rs:106` names lock poisoning (`relay store lock
  poisoned`); `main.rs:33` names the port-parse error. No `catch{}`
  swallows, no TODO/FIXME anywhere in `server/src/`.
- `server/src/lib.rs:194-197` `t.parse().unwrap()` parses header-name
  literals (`CONTENT_TYPE`, the loopback origin) — unreachable by
  construction; LOW hardening note only.
- `ts/persist.ts`, `ts/relay.ts`, `ts/design/tokens.ts`, `ts/canvas/
  painter.ts`, `ts/canvas/render.ts`: zero unnamed `throw new Error(`,
  zero `catch {}`, zero TODO/FIXME. All relay throws are `RelayError`
  (named class). The persist seam is the documented T23 contract.
- LOW note: `ts/persist.ts:87-88` — an `io.read()` transport error is
  indistinguishable from a blank first run (returns `''`). Documented
  behavior (FORMAT §1: the corruption refusal is at the parse boundary,
  not the io boundary); flagged so a future store with real disk errors
  reconsiders.
