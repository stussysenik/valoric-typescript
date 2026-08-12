//! CE-2: the code editor surface — placement. The editor is a TS seam that
//! dispatches the shared command registry (`commands.ts`) and consumes/produces
//! the canonical `App` projection (`ir/text-form.ts`). It is NOT a standalone
//! document: it holds only the text form, re-parses to `App` on every change,
//! and commits a parsed `App` through an injected callback — the shell owns the
//! log. Undo/redo/insert route through the shared `CommandId` seam, so the
//! editor and the canvas share one mutation path (SR-1, the spec falsifier:
//! "an edit made in the editor produces the same event log as the equivalent
//! canvas gesture").
//!
//! Placement decision (the spec's "Student implementation detail"): TS, not
//! Haxe. The command seam (`commands.ts`) and the text form (`text-form.ts`)
//! are both TS; the Haxe workbench (`ui/`, the sibling repo) owns the native
//! GUI projection. A TS editor seam consumes/produces the same `App` and the
//! same commands either way — the trace is satisfied, no second document model.

import type { CommandId } from '../workspace/commands.ts';
import { parse, print, type TextRefusal } from '../ir/text-form.ts';
import { tokenize } from './tokenize.ts';
import type { Token } from './tokenize.ts';
import type { App } from '../ir/toApp.ts';

export interface EditorConfig {
  /** Shared command seam — the editor dispatches undo/redo/insert here, the
   *  same `CommandId` path the canvas takes. Injected so the editor never
   *  touches the document log (not a standalone document). */
  readonly dispatch: (id: CommandId) => void;
  /** Commit a parsed `App` to the document. The shell wires this to its
   *  journalOp path; the editor never holds its own log. */
  readonly commit: (app: App) => void;
  /** The document the editor opens. */
  readonly initial: App;
}

export interface ParseResult {
  readonly app: App | null;
  readonly refusal: TextRefusal | null;
}

/** A diagnostic a view renders inline: the offending line (1-based), the rule
 *  name, and the message. Derived from the last parse refusal; null when the
 *  current text parses (CE-4). */
export interface Diagnostic {
  readonly line: number;
  readonly rule: 'editor_parse';
  readonly message: string;
}

export interface EditorSurface {
  /** The current text form — what the user edits. */
  readonly getText: () => string;
  /** The last parseable `App`, or null until the first valid parse. */
  readonly getApp: () => App | null;
  /** The last parse refusal, or null when the current text parses. */
  readonly getRefusal: () => TextRefusal | null;
  /** The diagnostic for the last refusal (offending line + rule + message),
   *  or null when the current text parses (CE-4). */
  readonly getDiagnostics: () => Diagnostic | null;
  // CE-5: caret + selection (character offsets into the text) and the
  // text-form tokenizer. These are editor-projection state, not document
  // state — they live in the text the user is editing.
  /** The caret position — 0-based character offset into the text. */
  readonly getCaret: () => number;
  /** The caret as {line, column} derived from the current text. */
  readonly getLineCol: () => { line: number; column: number };
  /** The current selection as {start, end} offsets, or null for no selection. */
  readonly getSelection: () => { start: number; end: number } | null;
  /** Move the caret to an offset, clearing the selection. */
  readonly setCaret: (offset: number) => void;
  /** Move the caret by {line, column}, clearing the selection. */
  readonly setLineCol: (line: number, column: number) => void;
  /** Set the selection to [start, end) and place the caret at the end. */
  readonly setSelection: (start: number, end: number) => void;
  /** Insert text at the caret (replacing any selection); advances the caret.
   *  Multi-line text is supported. Re-parses and, when valid, commits. */
  readonly insertText: (chars: string) => void;
  /** Tokenize the current text for syntax highlighting (CE-5). */
  readonly getTokens: () => Token[];
  /** Replace the text form; re-parses and, when valid, commits the `App`. */
  readonly setText: (text: string) => void;
  /** The verbs a code editor needs — all routed through the shared seam. */
  readonly undo: () => void;
  readonly redo: () => void;
  readonly insert: () => void;
}

function isRefusal(x: App | TextRefusal): x is TextRefusal {
  return 'rule' in x && x.rule === 'editor_parse';
}

function applyText(state: { text: string; app: App | null; refusal: TextRefusal | null }, text: string): {
  readonly app: App | null;
  readonly refusal: TextRefusal | null;
} {
  const parsed = parse(text);
  if (isRefusal(parsed)) {
    // A refused parse never drops the user's text and never overwrites the
    // last parseable `App` (CE-4): keep the text, retain the prior app.
    return { app: state.app, refusal: parsed };
  }
  return { app: parsed, refusal: null };
}

/** Offset (character index into the text) ↔ {line, column}. The text is the
 *  single source of truth; positions are derived so they can never drift. */
function lineCol(text: string, offset: number): { line: number; column: number } {
  let line = 0;
  let column = 0;
  for (let k = 0; k < offset && k < text.length; k++) {
    if (text[k] === '\n') { line++; column = 0; } else { column++; }
  }
  return { line, column };
}
function offsetOf(text: string, line: number, column: number): number {
  let l = 0;
  let c = 0;
  for (let k = 0; k < text.length; k++) {
    if (l === line && c === column) return k;
    if (text[k] === '\n') { l++; c = 0; } else { c++; }
  }
  return text.length;
}

/** The editor surface: a projection of the canonical `App`, wired to the
 *  shared command seam. It holds no document log of its own. */
export function createEditor(config: EditorConfig): EditorSurface {
  let { text, app, refusal }: { text: string; app: App | null; refusal: TextRefusal | null } = (() => {
    const initial = print(config.initial);
    return { text: initial, app: config.initial, refusal: null };
  })();
  // CE-5: caret + selection. Caret is a 0-based character offset; selection is
  // an optional [start, end) range in the same space. Both live in the text,
  // not the document — they reset when the shell re-prints the App (undo/redo).
  let caret = text.length;
  let selection: { start: number; end: number } | null = null;

  const applyAndCommit = (next: string): void => {
    const res = applyText({ text, app, refusal }, next);
    text = next;
    app = res.app;
    refusal = res.refusal;
    // Commit only a freshly-parsed App. On a refused parse `applyText`
    // returns the RETAINED prior app (non-null) — committing it would
    // re-journal the open document, so gate on success, not on non-null.
    if (res.refusal === null && res.app !== null) config.commit(res.app);
  };

  const setText = (next: string): void => {
    // A whole-text replacement (undo/redo, open) resets the caret + selection
    // to the end — there is no prior cursor position across a document swap.
    applyAndCommit(next);
    caret = next.length;
    selection = null;
  };

  // CE-5: insert at caret (replacing any selection), then advance the caret.
  // Multi-line text is supported — the new caret offset is end of inserted
  // text, and line/column are derived from it on demand.
  const insertText = (chars: string): void => {
    const start = selection ? selection.start : caret;
    const end = selection ? selection.end : caret;
    const next = text.slice(0, Math.min(start, end)) + chars + text.slice(Math.max(start, end));
    applyAndCommit(next);
    caret = Math.min(start, end) + chars.length;
    selection = null;
  };

  return {
    getText: () => text,
    getApp: () => app,
    getRefusal: () => refusal,
    getDiagnostics: () =>
      refusal === null ? null : { line: Number(refusal.path), rule: refusal.rule, message: refusal.message },
    getCaret: () => caret,
    getLineCol: () => lineCol(text, caret),
    getSelection: () => selection,
    setCaret: (offset: number) => { caret = Math.max(0, Math.min(offset, text.length)); selection = null; },
    setLineCol: (line: number, column: number) => { caret = offsetOf(text, line, column); selection = null; },
    setSelection: (start: number, end: number) => { selection = { start, end }; caret = end; },
    insertText,
    getTokens: () => tokenize(text),
    setText,
    undo: () => config.dispatch('edit.undo'),
    redo: () => config.dispatch('edit.redo'),
    insert: () => config.dispatch('insert'),
  };
}
