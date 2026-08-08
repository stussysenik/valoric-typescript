# Text Specification

## Authority

This change SHALL govern text-in-document under decision T39 (agreed
2026-08-08). `CLAUDE.md` remains repository law; `openspec/SPEC-CONTRACT.md`
governs change shape; `DOCS/FORMAT.md` pins the log to integer fields. Text
SHALL be document data carried in the path of a `content:` node — never a
string field, side table, or second store. A conflict between this spec and a
vision document is a stop condition: record it here, resolve it, then build.

## Objective

Let a document hold words. The IR proved layout, motion, and interaction with
integer data; the launch's template list and the rung-04 patient are
text-shaped, and real apps are mostly text. Text is the difference between a
page that shows numbers and a page a person writes. The smallest correct
shape is path-carried content: the log stays i64-only, the freeze holds, and
every existing surface (grammar, importer, emitters, undo, merge) gains one
uniform convention instead of a format change.

## Canonical state

A text node is `content:<node-path>/<escaped-text>` — a path that names BOTH
its anchor (`<node-path>`, an existing document node) and its text
(`<escaped-text>`, percent-encoded: `%` and `/` are always escaped, and
control characters, whitespace, and non-ASCII bytes are refused unescaped).
The folded state remains a projection of the log; text is identity, like every
other document address. Editing a headline is one remove + one add gesture —
undoable, replayable, and LWW-mergeable because the text's old and new bytes
are distinct paths.

## ADDED Requirements

### Requirement: text is path-carried content, refused unescaped or unanchored

A `content:` node SHALL carry an anchor and escaped text after the prefix; a
path without an anchor (`content:...` with no `/` after the node), an empty
anchor, a ghost anchor (no such node in the document — it would fold silently
and never render), or raw control/whitespace/non-ASCII text SHALL be refused
by name before any append. `%` and `/` SHALL be escaped in text; the
percent-encoded form is what the log stores, and a `%` SHALL open a valid
two-hex-digit escape (grammar-valid must imply decodable).

#### Scenario: plain text folds as one content node

- GIVEN a document with a `root` node
- WHEN an op appends `content:root/Hello%20World`
- THEN the op validates and the folded state holds the text as a node
- AND zero bytes are refused

#### Scenario: unanchored text is refused

- GIVEN an op appending `content:Hello` or `content:/Hello`
- WHEN the grammar validates the path
- THEN it refuses with `text_unanchored`, naming the path
- AND no byte is appended

#### Scenario: ghost-anchored text is refused

- GIVEN an op appending `content:root/0/Hello` where no `root/0` node exists
- WHEN the grammar validates the state
- THEN it refuses with `text_unanchored`, naming the path
- AND no byte is appended

#### Scenario: unescaped text is refused

- GIVEN an op appending `content:root/Hello World`, `content:root/Café`, or
  a bare `%` that does not open a two-hex-digit escape
- WHEN the grammar validates the path
- THEN it refuses with `text_unescaped`, naming the path
- AND no byte is appended

### Requirement: text length is bounded by the grammar, never a second definition

The cap SHALL be measured on the **encoded path segment** — the grammar's
`text.len()` on the string after the anchor's `/` — never on decoded
UTF-16 units. A text whose encoded segment exceeds 256 bytes SHALL be refused
by name before any append. The importer SHALL enforce the same measure at its
boundary (its refusal is `text exceeds the 256-byte encoded cap`), because a
decoded-unit cap accepts texts the fold then refuses.

#### Scenario: over-length text is refused

- GIVEN an op appending a `content:` path whose encoded text segment exceeds 256 bytes
- WHEN the grammar validates the path
- THEN it refuses with `text_too_long`, naming the path
- AND the refusal occurs before any append

#### Scenario: the importer measures the encoded segment

- GIVEN markup whose text is short in UTF-16 units but long when encoded
  (e.g. 85 accented characters — 510 encoded bytes)
- WHEN the importer reads it
- THEN it refuses with the encoded-cap refusal
- AND no event is emitted that the core would refuse

### Requirement: rich text is refused in v1

Text SHALL be one plain string per node — no marks, links, or styles inside a
string. A percent-encoded tag (`%3C`/`%3E`, the encoding of `<`/`>`) SHALL be
refused by name.

#### Scenario: an escaped tag is refused

- GIVEN an op appending `content:root/%3Cb%3EHello%3C%2Fb%3E`
- WHEN the grammar validates the path
- THEN it refuses with `text_rich`, naming the path
- AND no byte is appended

### Requirement: the markup importer round-trips text

`ts/adapters/markup/read.ts` SHALL parse text nodes, percent-encode them, and
emit `content:` paths — the blanket 'text nodes are not representable'
refusal SHALL be gone. Import → fold → emit → re-import SHALL converge on the
same document events.

#### Scenario: a headline imports as escaped content

- GIVEN markup `<div>Hello World</div>` in a supported dialect
- WHEN the importer reads it
- THEN the emitted events include `content:root/Hello%20World`
- AND the refusal list is empty

#### Scenario: special characters encode byte-transparent

- GIVEN markup `<div>Café and other things!</div>`
- WHEN the importer reads it
- THEN the text is percent-encoded (`Caf%C3%A9...`) with no refusals
- AND the encoded form round-trips through fold and emit

#### Scenario: over-length import refuses, never truncates

- GIVEN markup whose text node exceeds 256 characters
- WHEN the importer reads it
- THEN the refusal is named at the import boundary
- AND no truncated text is emitted

### Requirement: emitters render content as text children

`ts/adapters/react/emit.ts` and `ts/adapters/flutter/emit.ts` SHALL decode
`content:` paths and render the decoded string as the anchor node's text
children. Emission SHALL be deterministic: the same log emits the same bytes
every time.

#### Scenario: react renders a content node as text

- GIVEN a state with `content:root/Hello%20World` beneath `root`
- WHEN the react emitter runs
- THEN the emitted component body contains the decoded `Hello World` as text children

#### Scenario: flutter renders a content node as text

- GIVEN a state with `content:root/Hello%20World` beneath `root`
- WHEN the flutter emitter runs
- THEN the emitted Dart body renders `Text("Hello World")`

### Requirement: editing text is one remove + one add, and undo restores it

Editing text SHALL be one remove+add pair: because text is identity (old
and new bytes are distinct paths), changing a string SHALL remove the old
path and add the new one, and undo SHALL walk the DAG back to the previous
text exactly.

#### Scenario: an edit undoes byte-exactly

- GIVEN a document whose headline is `Hello World`
- WHEN the headline is edited to a new string and then undone
- THEN the folded state restores `Hello World` exactly
- AND the undo is byte-neutral with the original event replayed

### Requirement: text merges by LWW across devices

Two offline devices editing text SHALL converge by last-writer-wins on
`content:` nodes exactly as on any other node pair — no special text merge.

#### Scenario: two devices converge on a text conflict

- GIVEN the same document replicated to two offline devices
- WHEN each device edits the same headline, then the logs merge
- THEN the surviving text is the LWW winner
- AND the losing write is in the log and history, never silently dropped

### Requirement: the depth gate measures real content

`templates/leg.sh` SHALL fold, emit, and measure a template whose content is
real text — the ladder's content layer is proven by decoded strings, not by
display readbacks of integer data.

#### Scenario: the depth gate folds a text-bearing template

- GIVEN a registered template whose document carries `content:` nodes
- WHEN the depth gate runs
- THEN the fold is grammar-valid and the emitted artifact carries the decoded text
- AND the gate prints its component count and emitted bytes

## NOT PROVEN

- Every visual rendering of text (Face Law — the user's verdict).
- The 256-character cap's ergonomics on long-form content.
- Long-form articles, rich text, marks/links/styles (refused by `text_rich`).
- Text through every future emitter (svelte/vue emit text as of this change
  is unmeasured; react/flutter carry the rendering contract).
