# Tasks: emit-react

One commit per task. One `tasks/session.log` line per commit.

Release: **v0.5.0**, target 2026-12-20 (`DOCS/ROADMAP.md`).

## 1. Importer — ops, not state

- [x] 1.1 `ts/adapters/react/import.ts` — elements → paths, static props → fields,
      layout relationships → `expr` nodes. Every write goes through the binding with
      `w: "import"`.
- [x] 1.2 The refusal report: every unrepresentable element, prop, or relationship named
      with a reason. No guessing, no partial representation.
- [x] 1.3 **Gate:** import then one undo returns the document to genesis, byte-identical;
      a hook-driven component appears in the refusal report and nowhere in the document.

## 2. Emitter — source, not a runtime

- [x] 2.1 `ts/adapters/react/emit.ts` — document → plain React source, one file per
      document path, expression trees evaluated to values and derived props at emit time.
- [x] 2.2 **Gate:** two emits and a third after a fold from genesis are byte-identical;
      the output contains no log, no fold, and no evaluator.

## 3. The round trip — this is the release

- [x] 3.1 Import the canonical example page, edit it by pointing, wiring, and describing motion, emit,
       build, run.
- [x] 3.2 **Gate:** the running application's rendered DOM reflects all three edits,
       asserted headlessly. A screenshot is a `REVIEW` sitting and does not gate.

## 4. Target blindness

- [x] 4.1 Nothing under `core/` learns what React is.
- [x] 4.2 **Gate:** a grep test proving `core/` contains no `react` identifier in any
      casing, and that the dependency direction runs adapter → core only. **This gate is
      inherited and tightened by v0.6.0 — write it so the Flutter release only has to add
      one needle.**

## Parked (user sittings)

- `DECIDE` — the importable React subset: start at the smallest set that survives one
  real page from an existing project of the user's (confidence 0.9). **The user picks
  the page.**
- `DECIDE` — emitted source shape: one file per path, plain function components
  (confidence 0.8).
- `REVIEW` — the emitted application's face, once it runs.
