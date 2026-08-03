# CLAUDE.md — the law

This file is what must be true. `DOCS/FACTORY.md` is how it gets executed and verified.
Where they disagree, this file wins and the factory is the bug.

Sibling repo `~/Desktop/valoric` (Haxe) is **read-only from here**. Never edit it. It is
the kernel authority and the demo tree; this repo is the surface and the runtime.

---

## 1. What this is

Valoric is one typed document that a person edits three ways — by pointing at it
(Figma), by wiring it (Origami), and by describing motion over it (Framer) — with a
model proposing edits and the type system disposing of them. One document, three
verbs, no export step between them.

The product claim, stated so it can be falsified: **an edit made in any of the three
verbs is the same event on the same document, and the other two see it immediately.**
If a feature needs a bridge, a sync, or an export to make that true, it is not built.

## 2. Languages — closed set

**TypeScript and Rust. Nothing else.** This is D1, `agreed`.

| Layer | Language | Why |
|---|---|---|
| Document core, grammar, event log | Rust → WASM | one implementation, native + browser, deterministic |
| Surface, canvas, editors, tooling | TypeScript (strict) | fastest iteration, one ecosystem |
| Server edge | Rust | same core, no second model of the document |

Not Go, not Python, not Gleam, not Scala, not Clojure, not a new language. Every added
language is a second definition of the document and a second place for it to drift.
Fault tolerance is bought with a durable append-only log and a pure replay function,
not with a runtime — an OTP supervisor restarts a process; it does not restore a
document. If a task seems to need a fourth language, that is a signal the boundary is
wrong, not that the set should grow.

## 3. Local-first is the architecture, not a feature

- The document lives on the user's disk. The server is a relay and a cache, never the
  source of truth.
- All mutation is an **append-only event log**. State is `fold(events)` — pure,
  deterministic, replayable.
- Concurrent edits converge without a server round-trip. Convergence is proved by a
  property test (`replay(shuffle(events)) == replay(events)`), not asserted.
- Offline is the default path, not a degraded mode. If a feature only works online, it
  is a server feature and belongs behind a named seam.
- Undo is a first-class read of the log, not a stack bolted onto a mutable store.

## 4. Paradigm

Immutable data, pure transforms, `UI = f(state)`. Components dispatch intents and
render data; they hold no business logic.

**Constructive Data Modeling (Positive Space):** Invariants are modeled constructively
using positive-space principles. Types must represent only valid states, making invalid
states unrepresentable by construction (e.g. integer-only coordinates, duration offsets).
Parse unstructured inputs at system boundaries into verified-by-construction objects;
once parsed, downstream components assume structural correctness. Do not carry raw,
unvalidated primitives or rely on runtime validators/throws to enforce integrity.
Track invariants statically as compile-time checked type obligations. For details,
see `DOCS/CONSTRUCTIVE_MODELING.md`.

Strict TypeScript always; `any` is a defect, `as` is a defect outside a parser
boundary.

## 5. Gates, not sentences

A gate is a script that exits non-zero. `verify.sh` runs the cumulative suite.

- `pnpm check` — `oxlint` + `tsc --noEmit` at zero.
- `cargo test` + `cargo clippy -D warnings` at zero.
- Property tests for every convergence and replay claim.
- **A gate that only passes because a sentence exists is a defective gate.**
- **Gates print what they did not prove.** A green gate beside an honest `NOT PROVEN`
  line is worth more than a green gate that implies more than it tested.
- **No visual gate is ever self-certified.** An agent may build and serve the surface
  and stop. The user judges the face.

Red/green for bugs: a failing repro first, the smallest fix, the same repro green.

## 6. Code is a liability

Minimal is a consequence of essentialism, not a cap. Every line justified or absent. No
placeholders, no "temporary" code, no scaffolding for a subject that does not exist
yet. Target `<100 LOC` per unit — if the work needs more, decompose it. Touch only what
the task requires; no drive-by refactors.

## 7. Claude never commits or stages files

Attended sessions leave the tree dirty and say what changed. Committing is the user's
act. (Unattended `night/*` runs are the only exception, per the factory.)

## 8. Nothing load-bearing lives in chat

Any direction, verdict, or open question a future session needs goes to disk the same
session, dated: `DOCS/DECISIONS.md`, a spec under `openspec/changes/`, or
`tasks/session.log`. Conversation history is assumed lost. A settled verdict is re-read,
never re-derived.

## 9. Face Law

Held beside Figma, Resolve, or Linear, a screenshot that reads as a generic web page has
failed regardless of green gates. Professional tool, never a hobbyist toy. "It's early"
is not a defense — the bar applies to what exists today.

## 10. The moat is velocity, not secrecy

The concept is copyable and will be copied. What is not copyable in the same quarter:
the document model that makes three verbs one document, the gate discipline that lets
the thing be changed fast without breaking, and the local-first log that makes it
correct offline. Optimize every decision for **how fast the next change lands safely**.
A feature that slows the next ten features down is negative value even if it demos.
