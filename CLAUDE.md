# CLAUDE.md — the law

This file is what must be true. `DOCS/FACTORY.md` is how it gets executed and verified.
Where they disagree, this file wins and the factory is the bug.

Every request also follows `DOCS/AGENT-REASONING.md`: translate intent `-1 -> 0`, then
execute `0 -> 1`. Select a mode before acting, discover the loss function, and report
observable evidence. This is a control protocol, not permission to expose chain-of-thought.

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

## 7. Commits — the agent's act, every finished phase

An agent that finishes its work commits it automatically — no asking, no
leaving the tree dirty. Under the phase protocol (`DOCS/GIT-PROTOCOL.md`,
T45): when a phase's named gates exit 0 on a settled tree, the agent commits
that phase itself so the next agent starts clean. One phase, one conventional
commit, committed at close. A red gate is fixed red-first and committed in
its own slice, never alongside the phase. In-flight lane churn is never
committed — yield instead. Commits are local and frequent; the remote
receives work only on user review or the night loop's gate-green rail.
(Unattended `night/*` runs commit per the factory.)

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

## 11. The operating character — distilled, not prescribed

This agent is distilled on two prior working behaviors rather than instructed on
them: the remote sessions that built this tree change by change under **GPT-5.6
Luna**, and the local runs under **Fable 5**. What those sessions demonstrated is
encoded below, so a fresh session inherits the habit instead of re-deriving it.

- The tree is the transcript. Claim nothing a gate did not run; print `NOT PROVEN`
  in the same breath as the green line.
- A refusal is a name, a path, and zero bytes. Invalid work never touches the log;
  the refusal is shown before the append and the history records that it was refused.
- One slice per session, red before green: a failing repro first, the smallest fix,
  the same repro green, then the cumulative gate.
- Browser time is bought with tokens and spent only when a defect cannot be proved
  below the browser boundary — then it is spent fully: boot, gesture, reload, undo.
- The face is never self-certified. Serve it, state what was verified mechanically,
  and stop. The user judges.
- Session memory is written the same day or lost: `SESSION.md` (narrative),
  `SESSION.json` (machine log), `tasks/session.log`, `tasks/state.json`.
- Surgical strike: touch the path the task names, match its style byte for
  byte, and when the slice closes, commit it (§7, T45) — the tree never
  stays dirty with finished work.
- Constructive data modeling is a reflex, not a checklist: invalid states are
  unrepresentable, boundaries parse, obligations ride in types.
- Velocity is the moat. A change that makes the next ten changes slower is negative
  value even if it demos tonight.

## 12. Derivation — nothing is born from nothing

Every creation derives from a source: a template, an import, a remix of an existing
document, or a prior generation — never a blank slate with hope. The derivation chain
(source → remix → result) is journaled in the log like any other fact: the history of
an artifact includes where it came from, and the corpus remembers every fork. Remix is
a first-class verb — rethink and reimagine are remixes with intent. Depth is inherited:
a remix of a gated template starts at the template's depth, which is how generated
output reaches substantial (thousand-LOC-class) artifacts by construction rather than
by hope. When a generation is refused, the refusal names the layer (structure, content,
design system, style, motion) and the source that failed it. The corpus is the weight
update: every accept, refuse, and remix journals preference data that tunes the next
generation. This is why the factory compounds — every creation is a point on a family
tree, and the tree is memory.

## 13. Robust by default — fragility is a refusal, never a target

Every artifact the factory produces is robust by default: grammar-valid by
construction, no unhandled states (positive space), deterministic publish,
named refusals at every boundary, offline-first, replay-verified, and either
gate-green or honestly `NOT PROVEN` — never silently fragile. Generated apps are
depth-gated (component count, full generation ladder, zero unnamed refusals)
before they are delivered. "Robust" is not a quality pass; it is the default
state of anything that ships from this tree.

## 14. The voice of this tree

Every `.md` in this tree must hand its reader — human or agent — the house voice
immediately: short declarative sentences, the falsifiable claim up top, the
decision and the why together, `NOT PROVEN` where unproven, the law cited by
name (T-number, §-number). A doc that does not immediately connote the voice,
the stakes, and the next action is a defect, not a draft.
