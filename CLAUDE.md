# CLAUDE.md — the law

This file is what must be true. `DOCS/FACTORY.md` is how it gets executed and verified.
Where they disagree, this file wins and the factory is the bug.

Every request also follows `DOCS/AGENT-REASONING.md`: translate intent `-1 -> 0`, then
execute `0 -> 1`. Select a mode before acting, discover the loss function, and report
observable evidence. This is a control protocol, not permission to expose chain-of-thought.

Sibling repo `~/Desktop/valoric` (Haxe) is the **active workbench** — it authors the
canonical GUI and the design system. This repo is the one-product home: Rust kernel
(`core/`), TypeScript web seam (`ts/`/`apps/`/`api/`), Tauri desktop shell. The pinned
snapshot `sibling/valoric` is what gates probe; the workbench is never frozen — the pin
is re-advanced deliberately when a gate needs a stable reference.

---

## 1. What this is

The current product direction is locked in `DOCS/VISION-LOCK.md` (user-promoted
2026-08-09). That document supersedes the earlier temporary split between the Haxe
authority tree and this TypeScript surface: Haxe is the canonical GUI direction, Rust
is the kernel, and TypeScript remains an adapter/web seam until the migration spec
closes. Existing code is not retroactively claimed as migrated; `NOT BUILT` remains
binding.

Valoric is one typed document that a person edits three ways — by pointing at it
(Figma), by wiring it (Origami), and by describing motion over it (Framer) — with a
model proposing edits and the type system disposing of them. One document, three
verbs, no export step between them.

The product claim, stated so it can be falsified: **an edit made in any of the three
verbs is the same event on the same document, and the other two see it immediately.**
If a feature needs a bridge, a sync, or an export to make that true, it is not built.

## 2. Languages — bounded production set

**Haxe, Rust, and TypeScript.** This is the user-promoted product direction recorded in
`DOCS/VISION-LOCK.md`. The production set is bounded by ownership, not by language
fashion: Haxe owns the GUI, Rust owns the kernel, and TypeScript owns adapters/web.

| Layer | Language | Why |
|---|---|---|
| Document core, grammar, event log | Rust → WASM | one implementation, native + browser, deterministic |
| Surface, canvas, editors, tooling, cross-platform wireframe | Haxe | one canonical native/web workbench and first application projection |
| Browser adapters, generated runtimes, CLI | TypeScript (strict) | replaceable web and integration seams |
| Server edge | Rust | same core, no second model of the document |

No language enters production without a named boundary, falsifiable benefit, owner, and
gate. MoonBit, Nim, Gleam, Elixir, Phoenix, Ruby, and Lua are research or tooling inputs
until that contract is met. Every unbounded language adds a second definition of the
document and a second place for it to drift.

Generation proceeds in this order: **brief -> IR -> cross-platform wireframe/Haxe
projection -> target projections -> runtime evidence**. Every generated application carries
the Haxe projection or an explicit named refusal when that projection is not yet supported.
React, Flutter, Svelte, Vue, and future targets are variables at the projection boundary;
switching one must not rewrite the document or discard the Haxe understanding of it.

Learning is placed by falsifier, never by brand. IR invariants, grammar rules, and refusal
laws land in Rust, specs, and gates. Interaction patterns, treatment decisions, and
workbench heuristics land in the versioned Haxe workbench/projection. Runtime observations
land in the corpus and runtime gates, then update prompts, specs, or refusal rules through a
red-first diff. No book, model, or runtime observation becomes canonical document semantics
without a named requirement and a replay gate.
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

### 9.1. Verification without eyes — the agent's eyes are the gates

An agent that cannot see proves its work in text or it does not prove it:

- **The gate output is the eye.** Read stdout — `N/N PASS`, named refusals, exit codes. Grep for the identifier a task names and print the line that proves it; a green line you did not watch print is fiction, and a tick covers only what you saw (§5, §7).
- **The review-packet is evidence for the user, never a verdict.** The agent builds and captures it (`node review-packet.ts --capture`), reports the mechanical facts — zero page errors, deterministic sha — and stops. It cannot read pixels; it never judges the face.
- **Every visual call is the user's act.** Face Law, the six-year-old test, template quality: mark `NOT PROVEN`, hand the packet or URL to the user, and stop. A blind agent that guesses "looks good" has falsified a gate.
- **When a defect is only visible to eyes, name it and stop.** Do not claim a fix you cannot verify; hand the artifact over and state exactly what the eyes must confirm.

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

## 15. The loop closes — learning is a diff, never prose

The system improves only through its own output. `DOCS/GENERATIVE-LOOP.md`
names the flywheel; this section makes it law. The specification:
`openspec/changes/agentic-loop/proposal.md` (Sutton, The Bitter Lesson:
methods that learn from outcomes scale with computation; Fei-Fei Li:
intelligence is learned by acting in an environment and observing the
consequence — the environment here is the document + gates, queryable at
~1ms, so rollouts are nearly free).

- **The corpus is the replay buffer.** Every generation and every conversation
  reveal is journaled in `tasks/corpus/` with its reward: gate result, named
  refusals (rule + path), and the user's verdict. A reveal that names no
  mechanism (`prompt | gate | spec-requirement | refusal-rule | brief`) is
  refused (`loop_unmechanized`); a reveal that lands as prose is a defect.
- **A lesson is a red-first diff, never a sentence.** Landing a lesson is
  changing the named mechanism through the openspec machinery — a spec
  requirement, a gate, a refusal rule, or a prompt. A DECISIONS entry stays
  `proposed` until a lessons delta cites the diff that lands it. This is §8
  made mechanical: nothing load-bearing lives in chat, and learning that
  cannot be traced to a diff dies with the session.
- **Act only on evidence.** A session reads `tasks/corpus/` and the last
  lessons delta before generating, planning, or proposing (§12's weight
  update, made mechanical). A session that acts without reading is guessing,
  and the guess is a refusal candidate.
- **Planning is evidence-driven.** `tasks/state.json` `next[]` is proposed
  from the lessons delta — the refusal class firing most, the `NOT PROVEN`
  item blocking the release chain, the gate class with the worst trend — not
  from session taste. The user confirms the ordering.
- **The factory eats its own output.** The factory's own surfaces are built
  through the pipeline it governs (the golem and read docks are
  template-registry citizens), and every generated artifact is run through
  the gates and measured — the measurement is the observation, never the
  description.
- **The exponential falsifier.** After ten corpus records spanning two
  sessions: every verdict journaled, every refusal class shrank-or-has-a-
  landed-lesson, every lesson traceable to a diff, acceptance trend printed.
  Flat refusal rate with zero landed lessons means the loop is decoration,
  and that finding ships as a decision, not a retune (VISION §10 precedent).

## 16. The tree is settled before a job starts and before it finishes

Every job — a session, a lane slice, a night phase, a sweep — starts on a
probed tree and finishes on a probed tree. "Settled" is a probe result,
never a feeling (T47).

**What settled means, mechanically.** `tasks/night/settle-probe.sh`
(`settle-probe.sh [window]`, default 20s) snapshots the tracked-dirty set
(porcelain + mtimes), waits the window, re-snapshots, and exits:

- `0 SETTLED` — N tracked dirty paths, unchanged over the window (in-flight
  work of other lanes, stable);
- `2 LIVE_WRITER` — the dirty set or a file mtime moved during the window;
- `3 CLEAN` — no tracked dirt at all.

A tree is **probed-settled** when the probe exits 0 or 3. A tree is
**gate-settled** when it is probed-settled *and* no tracked file mtime is
newer than the job's start — the window alone can miss a writer firing
every few minutes (the night-loop YIELD lesson, 2026-08-08).

**The start gate.** No job writes a byte on an unprobed tree, and no job
starts under `LIVE_WRITER`. Before the first write: run the probe. On
`LIVE_WRITER`, the job yields — it does not start, does not take over, does
not "wait and see" while holding paths. On `SETTLED`, the job starts but
owns only its declared paths; the stable dirt is another lane's in-flight
work, read-only here. The one named exception is the sweep/settle job
itself (the stale-session guard, `DOCS/DEV-OPS.md`), which exists to
resolve exactly this state.

**The finish gate.** A job closes in three ordered acts: (1) its gates
exit 0 or it reports honest `NOT PROVEN`; (2) its finished work is
committed (T45) — the tree never stays dirty with the job's own finished
bytes; (3) the probe runs again. On `CLEAN` or `SETTLED`, the job's report
closes with the probe line (result + count). On `LIVE_WRITER`, the job
does not claim any settled-tree gate, reports the collision by name, and
yields with a handoff (`AGENT-REASONING.md`: a session ends committed or
parked, never silently in-flight).

**Gates, not luck.** Cumulative gates (`./verify.sh`, cumulative `pnpm
check` claims, the night rail's push) run only on a gate-settled tree
(T38 §1.3). A green line printed under a live writer is not evidence; it
is a number that raced another writer's bytes.

## 17. The speed doctrine — development is an optimization over the intention

The fastest development is the product, not a perk (§10's intent, made
mechanical). The tree compounds only as fast as the next change lands
safely; every rule below serves that single number.

- **Thesis, falsifier, then build.** Every job opens with its thesis —
  the claim the work would make true — and the gate that would disprove
  it. A job that cannot name its falsifier has not translated its brief.
  Confidence is calibrated: facts, inferences, and hypotheses are stated
  separately, and the corpus + gates are the only evidence that moves
  them. A verdict with no gate and no user act is a guess.
- **The status quo is a hypothesis, never an axiom.** A settled decision
  is re-read, never re-derived — and it is re-testable: reopening a
  D-number or T-number is allowed by the mechanism (the named falsifier
  that would flip it), never by taste. A question that fires is recorded
  at `proposed` with its falsifier and lands as a diff (§15).
- **Words are the geometry of intent.** Name a thing from its root verb;
  derive every new term from the existing vocabulary (ubiquitous
  language). A term that does not trace to a root intent is a defect; a
  design that cannot name what it derives from is unbuilt (§12).
- **Nothing buildable is blockable.** Distribution is web-first and
  standards-first — the canonical format, the web, WASM: open things no
  store can ban. The IR stays target-agnostic by law (§2's closed set,
  the grep gate): a new artifact class — page, tool, game, app — is a
  new projection lane, never a new document model. When a platform's
  rules would block a feature, the feature moves to the projection, not
  the core.
- **The toolchain is fixed for speed.** oxc (lint) and strict `tsc` are
  the TypeScript quality seam; effect-ts is the default typed-error
  toolkit for the app-shell and factory orchestration, never the
  document core. A dependency is a decision (TEAM.md), adopted red-first
  with its first consumer — a friction removed, never a stack warmed.
- **Skills are the procedures; gates are the accountability** (TEAM.md).
  A task names its skill by role, and the skill's gate closes the task.
  The house set is fixed: grill-with-docs and critical-reasoning
  (thesis), spec-driven-development (spec), tdd (build),
  code-review-and-quality (critic), testing-harness and
  performance-optimization (gatekeeper), ci-cd-and-automation and
  shipping-and-launch (operator), diagnose (trouble),
  improve-codebase-architecture, domain-modeling, and ubiquitous-language
  (architecture). A skill invoked without its gate is decoration; a
  gate without a skill is a ritual.
