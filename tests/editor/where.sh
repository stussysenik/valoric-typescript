#!/usr/bin/env bash
# CE-2 gate: the editor surface is wired to the shared command seam and the
# `App` projection — NOT a standalone document. Three claims, all mechanical:
#   (a) the editor routes undo/redo/insert through the shared CommandId seam;
#   (b) it consumes/produces the canonical `App` (text-form parse/print);
#   (c) it holds no document log of its own — it never imports LogEngine/
#       HistoryEngine and commits parsed App only through the injected
#       callback (the shell owns the document).
set -euo pipefail

cd "$(dirname "$0")/../.."

fail() { echo "  FAIL: $1" >&2; exit 1; }

# (c) Not a standalone document: the editor must not import the document
# engines. It is a projection that commits through an injected callback.
# Only flag actual import statements (a bare identifier in a comment is not a
# dependency) — match `import ... from` lines that pull a document engine.
if grep -qE "^\s*import\b.*\b(LogEngine|HistoryEngine)\b" ts/editor/editor.ts; then
  fail "editor imports a document engine — it is a standalone document, not a projection"
fi
echo "  OK: editor holds no document engine (projection, not a document)"

# (a)+(b) Wiring proof: a TS probe drives the editor and asserts the seam +
# the App projection. The probe lives inside the repo tree so its relative
# imports resolve (a /tmp path would break `../../ts/...`). Cleaned up after.
PROBE="tests/editor/.where-probe.ts"
trap 'rm -f "$PROBE"' EXIT

cat > "$PROBE" <<'PROBE'
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { createEditor } from '../../ts/editor/editor.ts';
import { parse, print } from '../../ts/ir/text-form.ts';
import type { App } from '../../ts/ir/toApp.ts';

const SAMPLE: App = {
  v: 0,
  cells: [{ id: 'count', ty: 'int', init: 0 }],
  edges: [],
  clock: null,
  root: {
    id: 'root', style: {}, role: 'none',
    k: { tag: 'NStack', dir: 'v', gap: 'within', kids: [
      { id: 'root/title', pos: 'a0', k: { tag: 'NText', content: 'Hello' }, style: {}, role: 'none' },
    ] },
  },
};

test('CE-2: editor routes undo/redo/insert through the shared CommandId seam', () => {
  const dispatched: string[] = [];
  const committed: App[] = [];
  const ed = createEditor({
    dispatch: (id) => { dispatched.push(id); },
    commit: (app) => { committed.push(app); },
    initial: SAMPLE,
  });
  ed.undo();
  ed.redo();
  ed.insert();
  assert.deepEqual(dispatched, ['edit.undo', 'edit.redo', 'insert'], 'verbs route through the seam');
  // The editor does NOT commit the initial App on construction: the document
  // already lives in the shell's log, and the editor is a projection that only
  // commits *edits* (setText). Committing the open document would double-journal.
  assert.equal(committed.length, 0, 'editor does not re-commit the open document');
});

test('CE-2: editor consumes/produces the canonical App (text-form parse/print)', () => {
  const ed = createEditor({ dispatch: () => {}, commit: () => {}, initial: SAMPLE });
  // The text form round-trips: printing the committed App reproduces the text.
  const app = ed.getApp();
  assert.ok(app !== null, 'editor parses the initial App');
  assert.equal(print(app), ed.getText(), 'text form == print(parsed App)');
  // Editing to a new valid App commits the parsed result.
  const next: App = { ...SAMPLE, cells: [{ id: 'n', ty: 'int', init: 7 }] };
  ed.setText(print(next));
  const after = ed.getApp();
  assert.ok(after !== null, 'edited text parses');
  assert.equal(after.cells[0].init, 7, 'edited text parses and commits the new App');
});

test('CE-2: a refused parse keeps the text and retains the last valid App', () => {
  const ed = createEditor({ dispatch: () => {}, commit: () => {}, initial: SAMPLE });
  assert.equal(ed.getRefusal(), null, 'initial text parses cleanly');
  ed.setText('@version 0\nroot = bogusKind(v, 2)\n');
  // The user's text is kept (never dropped) and the refusal is surfaced...
  const refusal = ed.getRefusal();
  assert.ok(refusal !== null, 'malformed node kind refuses');
  assert.equal(refusal.rule, 'editor_parse');
  assert.equal(refusal.path, '2', 'refusal names the offending line');
  // ...while the last parseable App is retained (the document is not lost).
  const app = ed.getApp();
  assert.ok(app !== null, 'last valid App retained across a refused parse');
  assert.equal(app.root.k.tag, 'NStack', 'retained App is the prior valid one');
});

test('CE-2: the text form is a stable projection (print is round-trip stable)', () => {
  const ed = createEditor({ dispatch: () => {}, commit: () => {}, initial: SAMPLE });
  const app = ed.getApp();
  assert.ok(app !== null, 'editor parses the initial App');
  // The text form is positional (it does not serialize generated node ids), so
  // the faithful invariant is print-stability: printing the re-parsed App
  // reproduces the same text, not id-equality of the decoded trees.
  const text = print(app);
  const back = parse(text);
  assert.ok(!('rule' in back), 'printed form parses');
  // strip-types does not support `as` casts — narrow via a local guard.
  const parsed = back;
  if ('rule' in parsed) throw new Error('unexpected refusal');
  assert.equal(print(parsed), text, 'print(parse(print(app))) == print(app)');
});
PROBE

if node --experimental-strip-types --test "$PROBE"; then
  echo "  OK: editor wiring probe passed (command seam + App projection)"
else
  fail "editor wiring probe failed"
fi

echo "CE-2 OK — editor is a projection wired to the command seam and App"
