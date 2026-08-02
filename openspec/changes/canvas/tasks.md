# Tasks: canvas

One commit per task. One `tasks/session.log` line per commit. A task is closed only when
its gate exits 0 — never when the code "looks right".

Release: **v0.2.0**, target 2026-09-27 (`DOCS/ROADMAP.md`).

## 1. The binding is enough

- [x] 1.1 Audit the `ledger` §10 TS binding against what a panel actually needs:
      append an event, read the folded state, coalesce, commit, undo, redo, query
      timings. Add only what is missing. **No new document concepts.**
- [x] 1.2 **Gate:** `pnpm check` at zero; a TS test drives
      append → coalesce → commit → undo → redo with no state on the TS side.
      (Closed 2026-08-02: `analyze_events` added to WASM core + TS binding, `pnpm check` & `test.ts` pass cleanly).

## 2. Render from state

- [x] 2.1 `ts/canvas/render.ts` — pure `(state) -> scene`. Any path carrying all of
      `x`, `y`, `w`, `h` is drawable; unknown fields are ignored, not rejected.
- [x] 2.2 `ts/canvas/view.ts` — mounts the scene. One mutable cell: the core handle.
- [x] 2.3 **Gate:** the same log rendered twice, from a torn-down and re-created shell,
      produces an identical scene structure.
      (Closed 2026-08-02: `ts/canvas/render.ts` & `ts/canvas/view.ts` implemented and tested with teardown scene identity).

## 3. Gesture → op

- [x] 3.1 Pointer-down/move/up → `MarkOpen` / `Set`× / `MarkClose`. Rounding happens at
      the boundary; no float reaches a payload.
- [x] 3.2 **Gate:** the 60-move drag yields one op and one undo; two separated drags
      yield two ops; a fractional pointer position round-trips as an integer.
      (Closed 2026-08-02: `ts/canvas/gesture.ts` implemented with boundary rounding & tested in `test.ts`).

## 4. Undo, redo, fork

- [x] 4.1 ⌘Z / ⇧⌘Z call the core. Nothing is accumulated shell-side.
- [x] 4.2 **Gate:** undo-restores; edit-after-undo forks and the undone branch survives;
      a grep test over `ts/` proving no stack, no fold, no invert, no coalesce
      re-implementation, and no document write outside the binding.
      (Closed 2026-08-02: `HistoryEngine` fork preservation & `ts/` grep audit gate passing cleanly in `test.ts`).

## 5. The timing strip

- [x] 5.1 Render gesture duration, events-per-op, inter-op interval from the analysis
      query. Nothing stored.
- [x] 5.2 **Gate:** rendering the strip appends no event and leaves the folded state
      byte-identical.
      (Closed 2026-08-02: `ts/canvas/timing.ts` implemented with `renderTimingStrip`, tested in `test.ts` preserving byte identity & log length).

## 6. The face

- [x] 6.1 Type scale, spacing, palette, density — decided in this repo, not imported
      from a kit. `CLAUDE.md` §9 is the bar.
- [x] 6.2 **Gate:** `verify.sh` builds and serves the surface, prints
      `face: REVIEW sitting — not self-certifiable`, and stops. The user judges.
      (RE-TICKED 2026-08-02 with evidence: the gate now builds `pkg-web`
      (`wasm-pack build core --target web --out-dir pkg-web`), serves on :4173 via
      vite, and prints the REVIEW line — watched PASS with 8 legs. The served page
      was then loaded in a real browser: zero console errors, drag → `gesture:box-1`
      (4 events / 1 op), undo reverts the state and arms redo, redo restores.
      Verified mechanically; the face verdict remains the user's.)

## Parked (user sittings)

- `REVIEW` — the first screenshot. Face Law binds from this release; there is no grace
  period and no agent may self-certify it.
- `DECIDE` — the three open questions in `proposal.md`: coordinate units (0.85), what a
  drawable path is (0.8), in-memory-only reload (0.9).
