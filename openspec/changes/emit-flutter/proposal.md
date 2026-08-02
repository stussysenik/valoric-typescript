# Proposal: emit-flutter — the release that falsifies or confirms the IR

> **Status:** proposal + spec. No code until the user approves.
> **Release:** v0.6.0 — "second emit: Flutter — the IR proved" (`DOCS/ROADMAP.md`).
> **Depends on:** `emit-react` closed and gate-green. T1 (closed language set), T6.

## Why

Read `DOCS/ROADMAP.md` §"the IR is the product" before this one. The argument in short:
**React alone proves nothing.** A document that emits React could be a thin wrapper over
JSX and no gate would notice, because JSX would be the only shape it ever had to fit.

Flutter is a different widget model, a different layout algebra, and a different runtime.
If the same document — unchanged, with no target-specific branch inside the core — drives
both a React app and a Flutter app, then the middle is genuinely an intermediate
representation. If it cannot, we learn that the middle was React-shaped all along, and
that finding ships as a decision rather than as a quiet retune. **This release is the one
that can say no**, which is why it is on the roadmap and not after it.

## On the language law — read this before objecting

`CLAUDE.md` §2 closes the implementation set at TypeScript and Rust. This change does not
open it. Dart is **an emit target, not an implementation language**: no Dart is compiled
into this repo's build, no Dart defines the document, and nothing under `core/` or `ts/`
depends on a Dart toolchain to be correct. Emitting Dart source is the same kind of act
as emitting JSX — the document produces text. The law forbids a *second definition of the
document*; it does not forbid the document from having a second reader.

The place this could go wrong is real and worth naming: if the emitter needs the core to
know what a `Widget` is, the law has been broken through the back door. That is precisely
what the grep gate below exists to catch.

## What Changes

One more emitter, no new core concept.

- **`ts/adapters/flutter/emit.ts`** — document → Dart source for a runnable Flutter app.
  Paths become widgets, fields become widget properties, expression trees are evaluated
  at emit time into values and derived properties.
- **The layout algebra meets its first real test.** React's box model and Flutter's
  constraint model disagree. Where the document cannot express something both ways, the
  disagreement is recorded as a **decision with a reason**, not patched with a
  target-specific branch.
- **The tightened grep gate.** `core/` contains neither `react` nor `flutter` nor
  `widget` nor `jsx`. One needle added to the test `emit-react` §4 already wrote.
- **No importer.** Flutter imports nothing at this release. The claim under test is that
  one document drives two targets, and an importer is not needed to test it.

## What This Change Does Not Do

- **No Flutter in the build.** `verify.sh` emits Dart and, if a Flutter toolchain is
  present, builds it; if not, the gate prints
  `flutter build NOT PROVEN — toolchain absent` and does not pretend.
- **No Dart in the repo's own source.** Not one line outside emitted output.
- **No shared widget abstraction layer.** A layer that both targets conform to would be a
  third target wearing a disguise, and it would let the core learn about widgets after
  all.
- **No native shells, no mobile deploy.** The app runs; shipping it is not this change.

## Success criteria

- One unchanged document emits both a React app and a Flutter app, and both render the
  same edits.
- The grep gate passes: `core/` knows neither target.
- Every place the two targets could not be reconciled is written down as a decision with
  a reason — an honest list here is worth more than an empty one.
- If the IR turns out to be React-shaped, **that is a valid outcome of this release** and
  ships as a `DECISIONS.md` entry, not as a workaround.

## Open questions for the user

- **Which Flutter layout primitives the document maps onto.** Recommendation: `Stack` +
  `Positioned` first, because it is the closest honest match to a canvas of positioned
  paths, and reach for `Row`/`Column`/`Flex` only when a document genuinely expresses
  flow. *Confidence 0.8.*
- **Whether the Flutter build is in the gate.** Recommendation: emit always, build when a
  toolchain exists, print NOT PROVEN when it does not. *Confidence 0.9.*
- **What happens if the models genuinely cannot be reconciled.** Recommendation: ship the
  finding. `VISION.md` §10 already lists the falsifiers; this is one of them and it is
  allowed to come true. *Confidence 0.95 — this is the whole reason the release exists.*
