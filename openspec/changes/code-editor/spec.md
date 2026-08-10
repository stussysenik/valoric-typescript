# Spec: code-editor

> Status: proposed. The repository has no code editor — only message-box
> textareas (`ts/workspace/aspect.ts`, `ts/canvas/app.ts`, `shell.ts`) and a
> graphical gesture editor (`ui/Edit.hx`). This spec adds a code editor as a
> **textual projection of the canonical IR** (`App`), so that editing text and
> editing the canvas are the same document mutation. It MUST NOT introduce a
> second document model (SR-1.2, SR-8).

## Traceability

- Vision: VISION-LOCK "one typed document", "raw IR and event log are the second
  doorway, never a requirement for ordinary work".
- Governing rules: SR-1 (one document, projections derive from the log),
  SR-2 (canonical IR), SR-3 (the editor's parse is per-project; its renders
  are runtime), SR-8 (constructive modeling — parse at the boundary).
- Consumes: `ir-optimization` (the canonical `App`), `ui/Edit.hx` (the
  pure `App→App` moves the editor must reuse), `ts/workspace/commands.ts`
  (the command seam the editor dispatches through).
- Produces: an editor surface; a typed text form of `App` (parse/print);
  editor→command→event pipeline. No new document model.
- Falsifier: an edit made in the editor produces the same event log as the
  equivalent canvas gesture — proven by a red-first test that performs the
      same mutation both ways and compares folded state.

## Definitions

- **text form** — a typed, grammar-valid textual serialization of an `App`.
  Human-editable. Parses to `App` or a named refusal with a line:reason.
- **editor** — the surface that displays and mutates the text form, dispatches
  typed commands, and re-parses to `App` on every change.
- **command seam** — `ts/workspace/commands.ts`; the editor MUST dispatch the
  same commands the canvas does (`insert`, `undo`, `redo`, …), so both surfaces
  share one mutation path.

## Requirements

- [x] CE-1 A typed text form of `App` MUST exist (`ts/ir/text-form.ts`), with a
      pure `parse(text: string): App | TextRefusal` and `print(app: App): string`.
      `print`→`parse` is identity (round-trip). The grammar is a closed,
      documented syntax — not the flat `State` path grammar, the canonical
      `App` grammar (`NStack/NText/NButton/NInput/NEach/NImg/NGrid/NScreen`,
      `Cell`, `EdgeData`, `ActionData`). A malformed line returns a refusal
      `{rule:'editor_parse', path:<1-based line>}`, never a crash.
      Verify: `node --experimental-strip-types --test
      tests/editor/round-trip.test.ts` — every fixture `App` (exercising all
      node kinds + set/toggle/incr acts) prints and re-parses to an equal
      `App`; a malformed node kind refuses at its line; a non-integer cell
      init refuses at the `@cell` line; a missing root refuses; a nested
      `set(cell, n)` act round-trips. GREEN (7/7). `pnpm check` clean.
      NOT PROVEN: that the text form is pleasant to read — taste is the user's.

- [x] CE-2 The editor is a TS seam (`ts/editor/editor.ts`) that dispatches the
      shared command registry (`commands.ts`) and consumes/produces the canonical
      `App` (`ir/text-form.ts`). Placement is TS, not Haxe: the command seam and
      the text form are both TS, so a TS editor seam consumes/produces the same
      `App` and the same commands the Haxe workbench projects — the trace is
      satisfied, no second document model. It is NOT a standalone document: it
      holds only the text form, re-parses to `App` on every change, and commits a
      parsed `App` through an injected callback — the shell owns the log.
      Verify: `bash tests/editor/where.sh` — proves the editor routes
      undo/redo/insert through the shared `CommandId` seam, consumes/produces
      the `App` (parse/print, print-stability), and imports no document engine.
      GREEN (4/4, exit 0). `pnpm check` clean.
      NOT PROVEN: that the Haxe workbench renders this same `App` in its Code
      rail — that is the `representation-workbench` projection, not the editor
      seam; the trace is satisfied either way.

- [x] CE-3 Every editor change MUST dispatch a typed command through the shared
      command seam (`commands.ts`) and land as a document event — the same path
      a canvas gesture takes. The editor MUST NOT mutate an `App` in place and
      MUST NOT hold its own document copy (`edit_not_document_event`).
      Verify: `node --experimental-strip-types --test
      tests/editor/same-event.test.ts` — performs insert/remove/prop-set in the
      editor and the equivalent gesture on the canvas; asserts the resulting
      event logs fold to equal state. The editor's commit is a DOCUMENT EVENT on
      the shared `journalOp` seam (mark_open/set/mark_close), not a private `App`
      mutation: the inserted/removed/changed node path is present in the folded
      log, the editor and canvas logs of the same `App` fold to one state, a
      prop-set in the editor produces the same delta as the canvas gesture, an
      add-then-remove reconstructs the original through the one shared fold, and
      only the three canvas-gesture event kinds ever reach the log. A refused
      parse never commits (invalid work is refused, never journaled).
      GREEN (7/7). `pnpm check` clean. Red-first held: the test was red before
      the App→ops bridge landed and before the parser emitted hierarchical path
      ids (the id scheme is the parent/child discovery convention `toApp`,
      `renderState`, and the bridge all share — flat `node:N` ids broke it).
      NOT PROVEN: that a human perceives the editor and canvas as one surface —
      taste and face are the user's.

- [x] CE-4 The editor MUST parse on every change and render diagnostics from the
      refusal: inline, at the offending line, with the rule name. A parse
      refusal does NOT lose the user's text — the editor keeps the last
      parseable `App` and shows the error; it never silently drops input.
      Verify: `node --experimental-strip-types --test
      tests/editor/diagnostics.test.ts` — feeds a mutation that breaks the
      grammar; asserts the refusal surfaces at the right line (1-based, matching
      the mutated line by construction, not by hard-coded index) and the prior
      `App` is retained; the user's text is never dropped; fixing the line
      clears the diagnostic and parses a fresh App. The retention half is in
      `editor.ts:applyText` (returns the retained prior `App` on refusal, gates
      commit on `refusal === null`); the parser records `declLine` per header so
      `TextRefusal.path` is the accurate offending line; `getDiagnostics()` derives
      the structured `{line, rule, message}` a view renders inline.
      GREEN (3/3). `pnpm check` clean. Red-first held: the test was red before
      `getDiagnostics()` existed. NOT PROVEN: that a human perceives the inline
      error placement — taste and face are the user's.

- [x] CE-5 The editor MUST support the verbs a code editor needs: caret +
      selection, undo/redo (shared doc undo, SR-1), multi-line edit, and
      tokenization for the text form's grammar. It does NOT need full language
      modes (TS/JSON) in slice 1 — it edits the `App` text form, which is its
      own small grammar. Undo/redo are NOT a private stack: they route through
      the shared `edit.undo`/`edit.redo` command seam (CE-2/SR-1) — the shell
      owns the document log; the editor is a projection.
      Verify: `node --experimental-strip-types --test
      tests/editor/interact.test.ts` — caret starts at end; setCaret/setLineCol
      move the caret and clear the selection and round-trip offset↔line/col;
      setSelection tracks a range and places the caret at the end; insertText at
      caret inserts and advances the caret and re-parses/commits a fresh `App`;
      insertText replaces a selection; multi-line insert is supported and the
      caret lands after it; setText (undo/redo/open) resets caret and selection;
      caret is clamped to [0, text.length]; getTokens tokenizes the current text;
      an insert that breaks the grammar refuses but retains the prior `App` and
      never drops the user's text (CE-4 invariant holds through insertText).
      `node --experimental-strip-types --test tests/editor/tokenize.test.ts` —
      the pure scanner: directives, keywords, strings/numbers/idents/punctuation,
      comment-to-EOL, line/column advance, non-overlapping monotonic span, error
      tokens, empty input, `\r\n` as one newline.
      GREEN (10/10 interact, 9/9 tokenize). `pnpm check` clean.
      NOT PROVEN: a CDP-driven browser run (`tests/editor/interact.sh`) — that
      needs a render layer that does not exist yet; the unit-testable core is
      proven here. General-purpose language support is a follow-on; slice 1 edits
      the `App` grammar only.

- [x] CE-6 The editor MUST round-trip with the canvas: open the same project in
      both, edit in either, and the other reflects it live (same fold, SR-1).
      Verify: `bash tests/editor/parity.sh` — (a) editor → canvas: an editor
      structural edit commits through the bridge onto the shared log; folding it
      (what the canvas reads every frame) reflects the added node; (b) canvas →
      editor: a `Gesture` move appends onto the shared log; an editor seeded
      from the folded document re-prints the moved position; (c) SR-1: an editor
      edit and a gesture on ONE log fold to one consistent document (two verbs,
      one fold), and only the three gesture event kinds reach the seam;
      (d) the canvas fold is a pure function of the log — a gesture move and the
      equivalent bridge-emitted field set fold to the same position.
      GREEN (4/4). `pnpm check` clean.
      NOT PROVEN: real-time collaborative editing — that is the
      `saas-reference` ephemeral-projection concern, not slice 1. A pixel move
      authored in the *text form* is not supported: `ir/text-form.ts` encodes
      structure + content, not `style.x/y` (`print` drops style). A move is
      authored on the canvas (the pointer verb) and reflected into the editor's
      view of the fold — proven in (b). Text-form style encoding is a follow-on.

## NOT PROVEN

- That a textual projection is the *preferred* authoring mode for all users —
  the canvas remains the primary verb; the editor is the second doorway
  (VISION-LOCK). Preference is a product verdict (REVIEW).
- Performance of parse-on-change at thousand-node scale — `saas-reference`.
- General-purpose language server features (completions, go-to-definition) —
  slice 1 edits the `App` grammar only; a full LSP is a follow-on.
- The face of the editor — Face Law §9; the agent serves the surface and the
  mechanical facts, the user judges.
