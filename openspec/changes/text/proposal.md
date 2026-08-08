# Proposal: text-in-document

## Verdict

The strongest objection to the current IR is that the launch's own template
list is text-shaped and the IR cannot hold a single word. `LAUNCH-01.md`
promises landing, marketing, product, and portfolio templates; the templates
change ships three numeric-only templates and names text `NOT PROVEN`; the
rung-04 patient (the user's next gate, Tue Aug 11) is a brownfield import of a
real app, and real apps are mostly text. Today `ts/adapters/markup/read.ts`
refuses text outright — `'text nodes are not representable'` — so the first
patient file with a headline will refuse before the import can begin.

## Why

Text is the difference between a page that shows numbers and a page a person
writes. Every future creation loop (create, remix, import) carries strings:
headlines, menus, hours, prices with currency symbols, captions. The numeric
IR proved layout, motion, and interaction; content is the remaining ladder
layer the depth gate measures by proxy (display readbacks of integer data).
Without text, the depth engine maxes out at data dashboards. The decision is
timed: the venue-16 freeze test is being built now — after the freeze, any
format change becomes a version migration. This decision must land before
the freeze, or the freeze locks the IR without text.

## The decision being proposed

Text is document data, and the log stays integer-only by FORMAT.md:59 (fields
map string keys to `i64` values — the freeze's line shape). The smallest
correct shape is **path-carried content**: a `content:` node whose path
carries the escaped string, with ordinary integer fields beside it.

- `content:<node-path>/<escaped-text>` — a node whose path names BOTH its
  anchor (`<node-path>`, an existing node in the document) and its text
  (`<escaped-text>`, percent-encoded: `%` and `/` are always escaped; the
  anchor's children inherit it).
- Text is identity, like every other document address: editing a headline is
  one remove + one add gesture (undoable, replayable, LWW-mergeable — the
  text's old and new bytes are distinct paths, so two devices converging pick
  the LWW winner exactly as they do for any other node pair).
- The emitters render the text: the react emitter writes the decoded string
  as the node's children; the markup importer reads text and re-encodes it on
  import (round trip: import → fold → emit → re-import → same document
  events).
- A closed cap on text length (`MAX_TEXT`, proposed 256 characters) and a
  refusal for unescaped input before any append.

## What this refuses

- No string fields in the log — the format stays i64-only (`text_string_field`).
- No text side-table or second store — text is a node like any other (T1).
- No unescaped text in a path, no text node without an anchor, no text above
  the cap — all refused by name before any append (`text_unescaped`,
  `text_unanchored`, `text_too_long`).
- No rich text in v1: no marks, links, or styles inside a string — one plain
  string per node (`text_rich`).

## Evidence today

- **FACT:** `ts/adapters/markup/read.ts:251` refuses text nodes by name —
  "text nodes are not representable" — so the importer drops nothing but
  imports nothing textual either.
- **FACT:** `DOCS/FORMAT.md:59` pins event fields to `i64` — any string-field
  design is a format change crossing the freeze boundary.
- **FACT:** the templates change (closed 2026-08-08) names text `NOT PROVEN`
  and ships content as display readbacks of integer data only.
- **FACT:** the rung-04 patient is a brownfield import — the wedge that will
  hit text first, on the user's schedule (Tue Aug 11).
- **INFERENCE:** percent-encoded path-carried text is the smallest change
  that keeps the format, the freeze, the wasm boundary, and every emitter
  intact; the cost is that editing text is a remove+add pair, not a `set`.
- **HYPOTHESIS:** one `content:` convention across the importer, the
  emitters, and the depth gate makes landing-class templates buildable and
  the patient importable with zero format migration.

## Open questions

1. Text length cap: 256 chars is a working bound (proposed, 0.7); long-form
   content (articles) is a later shape, refused until then.
2. Unicode policy: percent-encoding is byte-transparent — the doc holds the
   decoded string on emit (proposed: UTF-8, escaped as raw bytes, 0.8).
3. Where the cap is enforced: the grammar (core) vs the emitter (TS). A core
   cap is law for every surface (proposed, 0.9); an emitter cap is a second
   definition (refused).

## What closes it

The decision lands in `DOCS/DECISIONS.md` as a proposed T-number (promotion
is the user's act), the refusal names join the closed set, and a spec + build
lane follows with the red-first gates: importer round trip, emitter render,
undo of an edit, two-device LWW on a text conflict, and the depth gate
measuring real content. `NOT PROVEN` until then: every visual rendering of
text (Face Law), the text cap's ergonomics, long-form content.
