# CLAUDE.md — the law

This file is what must be true. `DOCS/FACTORY.md` is how it gets executed and verified.
Where they disagree, this file wins and the factory is the bug.

**First read:** before any product/architecture decision, read `DOCS/CONSTITUTION.md`
(the load-bearing decisions on what we build, in what language, and who touches what).
It sits above PRODUCT.md and VISION.md: it names the language boundaries, tool roles,
folder barriers, and production-chain metaphor. An agent that decides without reading it
is guessing — and the guess is a refusal candidate.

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

**Specification-first generation (the Lean model):** Valoric is to application
generation what Lean is to mathematics — a system where you write the specification
and the factory synthesizes code *and* the proof that the code meets it. The IR is the
specification language; the factory's gates are the proof checker; the generation
pipeline (brief → IR → Haxe projection → target) is the synthesizer. Operationalized
from the Lean model (de Moura, Peterman Pod 2026-08-10):

- **Inefficient program as specification.** A naive implementation *is* a correct
  specification. The AI generates the efficient version and proves equivalence to the
  naive one. When you know what you want but not how to optimize it, write the slow
  correct version and let the factory optimize + prove.
- **Proofs over tests.** "Testing shows the presence of bugs, never their absence." A
  proof covers *all* cases; a test covers the cases you thought of. Where a behavior can
  be specified, the gate is a proof, not a test suite. For the specified property, prove
  it once and hold it forever; tests remain for the unformalizable (latency, feel, gaps).
- **AI as proof maintainer.** The real cost of formal verification was never writing the
  proof — it was *maintaining* proofs as code changes (changing code breaks proofs the
  way it breaks tests). The factory eliminates this: when the spec changes, the AI
  regenerates the implementation *and* the proof together. Proof maintenance is the
  factory's job, not the human's.
- **Proof checking = type checking.** The kernel that checks proofs is small and
  trustable (~5,000 lines in Lean). Valoric's equivalent is the Rust fold + the gate
  scripts: small, deterministic, the only thing that must be trusted. Everything else
  can be regenerated.
- **Human-in-the-loop as spec author.** People define *what* they want (the spec); the
  factory implements and proves it. "People love to write prototypes. Transforming it
  into a product is never fun." The factory owns the transformation; the human owns the
  intent.
- **Dependent types as invariants.** A type may depend on a *value* (e.g. a field whose
  type is a proof that `index < len`). Illegal states become unrepresentable by
  construction, not by runtime check. This is constructive data modeling, made
  machine-checkable.

## 5. Gates, not sentences

A gate is a script that exits non-zero. `verify.sh` runs the cumulative suite.

- `pnpm check` — `oxlint` + `tsc --noEmit` at zero.
- `cargo test` + `cargo clippy -D warnings` at zero.
- Property tests for every convergence and replay claim.
- **Proofs over tests, where a spec exists.** A proof covers all cases a test cannot.
  Where a behavior is specifyable, the gate is a proof (property test, replay
  invariant, byte-identical artifact), not a sampled test suite. Tests guard the
  unformalizable residual — latency, visual feel, target-specific gaps — never the
  specified core.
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
is not a defense — the bar applies to what exists today. **The visual is the product.**
For a generative product the surface is not packaging around the engine — it is the
first and loudest signal a stranger reads. A working journey behind a generic face is
an unshipped journey. See the measurable bar: `DESIGN.md` §0 (Visual Contract).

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

## 18. Long-horizon execution — continuity, not permission bypass

`./long-horizon.sh` is the universal agentic mode for work that spans multiple
sessions. It is a launcher over the same factory, not a second product model. It
selects the explicitly configured long-horizon agent, runs fresh contexts below the
150k ceiling, and resumes from `tasks/night/handoff.md` after compaction, wall caps,
or crashes. Auto-compaction is enabled in `.opencode/opencode.json`.

- Optimize `L = (tokens × attempts) / units_landed_green`, not token volume or agent
  activity. A context reset is successful only when the next session can resume from
  disk without reconstructing chat.
- Every phase remains one bounded work order, one gate, one local commit, and one
  durable checkpoint. The launcher may repeat phases; it may not silently broaden the
  work order.
- Autonomy covers repository inspection, declared-path edits, tests, lint, local
  commits, and evidence. User decisions, visual verdicts, payments, publishing,
  force/destructive git operations, and external paths remain refusal boundaries.
- The long-horizon model name is configuration, not evidence of quality. Gates,
  artifacts, user outcomes, and `NOT PROVEN` claims remain the only evidence.

## 19. Full-stack observability — one action, one trace

The user-visible action is not complete until its trace is inspectable from intent to
projection. Every supported interaction SHALL be attributable to one correlation id and
walkable through: `intent -> window -> command -> event log -> persisted bytes -> fold ->
projection -> outcome`. A screenshot, database row, or green unit test alone is not the
trace. The canonical document remains the append-only event log; database, web, native,
and Haxe/GUI views are projections and SHALL NOT become competing authorities.

- A failing bridge is a missing or contradictory link in that trace. The first artifact
  for a bridge is a red test at the deepest seam that reproduces the user-visible break.
- Every refusal records its rule, path, correlation id, zero-byte outcome, and visible
  window/state. Invalid work never reaches the canonical log or persistence projection.
- Every end-to-end test names the expected GUI/window state before and after each action.
  A storyboard is an executable interaction record, not a prose screenshot list.
- Haxe owns the canonical GUI direction and may use a Dear ImGui-style immediate-mode
  surface, but it must dispatch the same typed commands and read the same folded state as
  the web seam. No GUI toolkit may introduce a second document model.
- FlowDeck is the only Apple build/run/test/UI/log boundary. If no Xcode target or saved
  FlowDeck config exists, the work is `NOT PROVEN`, not silently validated with another
  Apple CLI.
- A full-stack gate SHALL print the trace ids, event count, persisted-byte fingerprint,
  folded-state fingerprint, visible window names, and explicit `NOT PROVEN` layers.

## 20. Expert-equivalent outcomes — breadth is not competence

The target is not to imitate an expert human in prose. The target is to produce an
artifact, decision, or diagnosis that survives the constraints an experienced human
would apply after years of study and production exposure. A model's broad pretrained
knowledge is a retrieval prior, not proof of understanding. Quantum theory, frontend
practice, or any other literature-heavy domain still requires source checking, derivation,
and falsification at the boundary where the decision matters.

For work that could replace or materially affect the work of a four-to-ten-year
production practitioner, raise the loss function before raising the scope:

1. **Recover the real job.** Name the user, artifact, environment, deadline, budget,
   failure cost, and what the person does today. Treat the request's proposed solution as
   a hypothesis until the job is clear.
2. **Build the evidence base.** Read the relevant source code, tests, repository law,
   primary literature, specifications, and production constraints. Prefer primary sources
   and local evidence. Record facts separately from inference, hypothesis, and analogy.
3. **Model the invariants.** State the inputs, outputs, contracts, edge cases, threat
   model, operational limits, rollback path, and approval boundary. Make invalid states
   unrepresentable where the type system can carry the obligation.
4. **Choose like an accountable practitioner.** Compare at least the simplest viable
   approach and the strongest alternative against correctness, maintenance, latency,
   cost, security, accessibility, and reversibility. Explain the rejected option and the
   evidence that would change the decision.
5. **Prove the smallest vertical slice.** Write the failing test or contract first. Build
   the smallest artifact that exercises the risky assumption. Use realistic fixtures,
   adversarial inputs, deterministic replay, and production-shaped failure handling.
6. **Run the critic pass.** Ask what an experienced reviewer would reject: silent data
   loss, unsafe defaults, race conditions, stale assumptions, weak observability, poor
   UX, inaccessible interaction, operational toil, and an outcome that only works in the
   happy path. Fix findings in priority order, not by aesthetic preference.
7. **Calibrate the verdict.** Report the evidence line, confidence, remaining uncertainty,
   and the next falsifier. Never convert fluent explanation, literature familiarity,
   generated LOC, benchmark reputation, or a green unit test into a claim of expert
   equivalence.

The output standard is **expert-shaped work**: explicit assumptions, primary evidence,
correct boundaries, tested behavior, operational recovery, and honest uncertainty. Human
judgment remains load-bearing for irreversible product decisions, visual quality,
domain-specific safety, legal or financial consequences, and any claim the available
evidence cannot settle. Those are `REVIEW`, `DECIDE`, `DEVICE`, or `SCHOLAR` sittings,
not gaps the model may fill with confidence.

Every session operating under this bar MUST print:

- `USER OUTCOME`: the concrete human result being advanced;
- `EVIDENCE`: commands, sources, fixtures, and observed outputs;
- `RISKS`: the production failure modes considered;
- `NOT PROVEN`: the claims still requiring a human or a stronger experiment;
- `NEXT FALSIFIER`: the smallest act that could change the verdict.

This section changes the optimization target from persuasive completion to reliable
consequence. The measure is what a qualified practitioner could safely rely on, not how
much the model appears to know.

## 21. Stage-aware compounding — the organism knows where it is

The product is currently in **`-1 -> 0`**: recover the real problem, choose the narrow
wedge, make the first useful artifact, and observe a real person completing the value
event. We are not in scale, optimization, platform breadth, or growth. A green internal
system is useful only when it reduces uncertainty about that transition.

Every new chunk of work SHALL be treated as a lineage, not loose activity. Before acting,
classify it as one of:

- **`-1` discovery:** user, job, pain, alternative, loss, and falsifier are unclear;
- **`0` contract:** the wedge, artifact, approval boundary, and acceptance gate are
  explicit but not yet proven by a real user;
- **`1` proof:** a named user completes the value event and the artifact survives the
  declared quality gate;
- **`2` repeat:** the value event repeats for the same or another qualified user;
- **`3` scale:** retention, economics, reliability, and distribution justify expansion.

The current queue MUST remain at `-1 -> 0` until the first patient completes and repeats
the named value event. No work may silently promote the stage because the codebase grew,
the model generated more output, a benchmark improved, or an internal gate turned green.

### Chunk protocol

For every new work chunk, write a durable record before implementation containing:

1. **Lineage:** parent goal, current source head, related change, and isolated scope;
2. **Stage:** `-1`, `0`, `1`, `2`, or `3`, with the reason it belongs there;
3. **User outcome:** the human act or uncertainty this chunk changes;
4. **Artifact:** the concrete thing that will exist afterward;
5. **Gate:** the smallest falsifier and exact verification command;
6. **Dependencies:** what it consumes, what it may change, and what it must not touch;
7. **Learning update:** which prompt, spec requirement, refusal rule, gate, or brief will
   change if the result teaches us something;
8. **Next cell:** the one bounded follow-up that the evidence earns, not the most exciting
   adjacent feature.

The worktree is the organism's body and the corpus is its memory. Separate lineages by
path and change. Give each one owner, contract, gate, and checkpoint. A child may inherit
validated vocabulary and fixtures from its parent, but it may not inherit an unproven
claim. A lesson must land as a red-first diff to the mechanism that produced the lesson;
prose-only learning is discarded.

### Stage transition law

Stage transitions are earned by evidence and recorded on disk:

- `-1 -> 0`: a named wedge, artifact, approval boundary, and falsifiable gate exist;
- `0 -> 1`: one named user completes the artifact's value event;
- `1 -> 2`: that value event repeats with measured friction and no hidden manual rescue;
- `2 -> 3`: retention, cost, reliability, and distribution evidence support expansion.

If a chunk cannot name the stage transition it serves, it is scope drift. Route it to
`parked`, research, or a future change. If evidence contradicts the current stage, update
the stage record first and only then reprioritize the queue. The next action comes from
the worst unresolved uncertainty, refusal class, or user failure, never from novelty.

Every session MUST report:

- `CURRENT STAGE`: the stage and the evidence for it;
- `CHUNK LINEAGE`: the parent, isolated scope, and inherited contracts;
- `STAGE DELTA`: the uncertainty reduced or the transition approached;
- `LEARNING DIFF`: the mechanism changed, or `NONE` with a reason;
- `NEXT EARNED ACTION`: one bounded action justified by the evidence.

This is the product's developmental loop: isolate, test, observe, preserve, and compose.
Like a healthy organism, it grows by retaining useful adaptations, not by confusing mass
with maturity.

## 22. Test substrate — distinguish the failure class

The test stack is not one runner and a green number is not a product verdict. Select the
smallest layer that can falsify the behavior, then add the deeper layer when the behavior
crosses that boundary. The canonical matrix and commands live in `DOCS/TESTING.md`.

- **Domain and replay:** existing `node:test` suites and `./verify.sh` prove grammar,
  convergence, persistence, and deterministic transforms. Do not migrate them to a new
  runner without a measured benefit.
- **Fast TypeScript seam:** Vitest proves focused module contracts in seconds. Its scope is
  `tests/**/*.test.ts`; it is not a substitute for browser execution.
- **DOM/component behavior:** Testing Library tests what a user can query and do. Use
  roles, labels, and visible text; do not assert private component state or implementation
  selectors. This layer becomes mandatory when reusable React components exist.
- **Real GUI behavior:** Playwright runs the built app in Chromium and mobile Chromium.
  Supported journeys must name the initial window, user action, expected state, and
  persisted outcome. Keep traces, screenshots, and videos on failure.
- **Accessibility:** `@axe-core/playwright` is an automated WCAG A/AA check. It catches
  only detectable violations; keyboard, screen-reader, and inclusive user review remain
  `NOT PROVEN` until performed.
- **Visual quality:** screenshots and review packets are evidence for the user, never an
  agent verdict. A browser test can prove geometry, state, and absence of page errors; it
  cannot certify taste, hierarchy, or professional quality.

Jekyll is intentionally not installed: it does not exercise this TypeScript, React, WASM,
or GUI product. Storybook is deferred until the UI has reusable component seams; then its
stories can become component-state fixtures shared with Vitest and Playwright. Do not add
tools for brand recognition. Add a tool only when it covers a distinct failure class and
its command is wired into a gate.

## 23. The session budget — 150k-200k tokens is the hard cap

A single session MUST NOT exceed ~150k-200k cumulative tokens of context and
generation. This is a hard ceiling, not a target. Beyond it the session becomes
unrecoverable: compaction loses the thread, the handoff cost exceeds the work
landed, and every token spent recovering context is a token not spent on product.

- **Optimize `L = (tokens × attempts) / units_landed_green`.** Token volume is a
  cost, not a product. An agent that reads 200k LOC to answer a question that a
  200-line grep could have settled is burning the user's budget, not being
  thorough.
- **The one-read rule.** After two greps for an identifier, read the top result.
  Do not keep grepping. More greps do not produce better understanding — they
  burn context window.
- **Delegate deep reads.** A sub-agent that reads a 4,000-line file returns a
  200-line summary. The main session never pays for the full file unless the
  task is to edit it.
- **Halfway checkpoint.** At ~100k tokens the session MUST assess: how many
  slices remain, what is the cheapest verification for each, and what can be
  deferred. If the remaining work threatens the cap, commit the finished slices,
  park the rest with a durable handoff (`tasks/single-surface/handoff.md` or
  `tasks/night/handoff.md`), and exit clean. A session that does not exit is
  swept by the stale-session guard.
- **Context hygiene.** Do not re-derive settled verdicts. A `DECISIONS.md`
  entry, a spec, a `NOT PROVEN` line, and a `state.json` field are all cheaper
  to re-read than to re-derive. The tree is the transcript.
- **Waste is a defect.** Repetitive re-reading, re-stating the same plan, or
  generating prose where a one-line commit message would close the slice — these
  are defects, not thoroughness. Stop and commit before the cap forces an
  expensive compaction.
- **Real inference is the target.** The session's job is to find the exact logical
  relationship the user's intention names — not to explore broadly, not to map the
  whole tree, not to "understand the codebase." The NLP intention is the loss
  function: every read, every grep, every turn is a hypothesis about the shortest
  path from the question to its answer. A session that reads 600 lines to answer a
  question a 20-line grep could have settled has burned the user's budget, not been
  thorough. Size the read to the question, not the question to the read.

### 23.1 Token discipline — the concrete rules (enforced 2026-08-10)

The abstract rules above were not enough: a prior session burned context reading
the full 600-line `ts/golem/index.ts` repeatedly and dumping entire `verify.sh`
logs into context. These concrete rules close the gap. They are law, not advice.

- **Read in slices, never whole files.** Use `Read` with `offset`/`limit`. A
  600-line file is NEVER read in full unless the task is to edit every part of
  it. Locate the region (grep), then read ~40 lines around it. If you need the
  whole file's shape, delegate to an Explore sub-agent and take its summary.
- **Grep first, read once.** After two greps for an identifier, read the top
  result in a slice. Do not keep grepping, and never re-read the same file in
  full. More reads do not produce better understanding — they burn the window.
- **Filter every command output.** `verify.sh`, `grep`, `cat`, `git log`,
  `find` — pipe through `tail`, `head`, or `grep -E` before it hits context. A
  200-line log becomes 8 lines of pass/fail. Never let a raw full-suite dump
  accumulate across turns.
- **Verify cheap first, cumulative last.** Run the ONE unit test for the file
  you touched (`node --experimental-strip-types --test ts/x.ts`) before the full
  `./verify.sh`. The cumulative gate is the expensive last check, not the first.
- **One intention, one file read per turn.** A turn that reads three full files
  and runs two full suites is bloat. One targeted read, one small edit, one
  cheap verification — then commit or stop.
- **The 150k gut-check.** If you notice you've been reading full files or
  accumulating logs, STOP. Commit the verified work in your context right now,
  even if the slice feels small. A committed small slice beats a compacted
  giant one.

## 24. Localhost is a control system — read its feedback, don't guess

The running environment is not "the app." It is a **control surface**: a graph of
boxes (processes), each with inputs (HTTP, events, CLI), state (a store, a
ledger, a DB), and **feedback** (stdout, an append-only event log, a health
endpoint, a status code). You do not know what a box is doing by reading its
source. You know it by reading its feedback. The source is a hypothesis; the
log line is evidence. Engineering this surface is the discipline of **closing
the loop** — intent in, observable response out, and the gap between them is the
bug you are hunting. This is the §9 binary truth applied to a running system:
"it compiles" and "it returns 200" are not "it works." The trace is.

A real engineer working this surface behaves like an interaction designer
reasoning about feedback loops: every action has a response, every response has
a latency, and the two together tell you which box is lying. You read the
messages, you piece them together across boundaries, and you trust the bytes
that actually moved — never the sentence that claims they did.

### 24.1 The runbook — what is actually running (probed, not assumed)

Treat this map as a probe result that decays. Before relying on it, re-probe
(`lsof -iTCP -sTCP:LISTEN -P -n`). The settled state as of the last probe:

**This repo — `valoric-typescript`**

| Box | Binding | Role + evidence |
|---|---|---|
| `valoricd` (Haxe relay — `sync/Valoricd.hx`; `/v0/golem` is a transparent OpenAI `chat/completions` proxy that injects `Authorization: Bearer <GOLEM_KEY>` server-side — key never leaves the relay; see `DOCS/DECISIONS.md` T58) | `127.0.0.1:4640` | **Real instance.** Runs from sibling `~/Desktop/valoric/`, store=`./store` (5 projects; per-project ledger: `events.jsonl` + `versions.jsonl` + `HEAD`). Logs → `/private/tmp/valoricd.log`. API: `POST /v0/offer·/v0/send·/v0/golem·/v0/seed·/v0/checkout`, `GET /v0/pull/<c>·/v0/boundary·/v0/projects·/c/<c>`. **NOT PROVEN at network boundary:** `GOLEM_KEY` is currently unset, so `/v0/golem` returns a config fault until the key is provisioned (config act, not a code bug). |
| `valoricd` — second instance | `127.0.0.1:56347` | Temp/empty store, runs from this repo's `server/` dir. |
| `pnpm dev` (vite) | port 5175 | **NOT running** unless you started it. |

**Sibling workbench — `valoric` (Haxe), the live GUI authority**

| Box | Binding | Role |
|---|---|---|
| vite dev server (Haxe workbench) | `127.0.0.1:8011` | GUI seam; shares the `valoricd` on 4640. |
| valoricd | `127.0.0.1:4640` | Shared (above). |

**`valoric-reflex` (Python Reflex app)**

| Box | Binding | Logs |
|---|---|---|
| backend `reflex run` | `*:8000` (`/ping`, `/_health` → 200) | `/private/tmp/valoric_reflex_run.log` |
| frontend react-router dev | `*:3000` | — |

Wiring: `.web/env.json` points `PING` / `EVENT` (ws) / `UPLOAD` / `HEALTH` at `localhost:8000`.

**Other localhost (separate projects — read-only surfaces here)**

| Box | Binding | Health / note |
|---|---|---|
| postgres | 5432 (loopback) | DB for whichever app owns it. |
| ollama | 11434 (loopback) | Local model runtime. |
| omnigent | 6767 (loopback) | `{"status":"ok"}` · sqlite · logs → `~/.omnigent/logs/server/` |
| langflow | 7860 | `/health` → `{"status":"ok"}` · backend-only. |
| host.serve (math engine) | 8100 (loopback) | `/solve?p=&domain=` · logs → `/private/tmp/math_engine.log` |
| gemini-claude bridge | 4000 | `Running OK`. |
| nginx | 9090 | Reverse proxy / static. |
| python http.server | 8200 | Static. |
| dart devtools / tooling-daemon | 9100 / 51762 | Flutter tooling. |
| cloudflared | 20241 | Tunnel. |

### 24.2 The feedback discipline — how to work the surface

This is the control-flow mindset made mechanical. It is law for any task that
touches a running box, because a blind agent that guesses "it works" has
falsified a gate (§9, §9.1).

1. **Own the process so you can see its feedback.** A detached server hides its
   stderr behind a PID you never read. If a box is already running detached,
   restart it under a captured log (`nohup <cmd> > /tmp/<box>.log 2>&1 &`) and
   tail that file. A clean `200` can still hide a streamed `ChunkLoadError` /
   `SyntaxError` that only the log shows. The log is the box's honest mouth.

2. **Read the messages, piece them together across boundaries.** A user action
   crosses intent → window → command → event log → persisted bytes → fold →
   projection (§19). When it breaks, the break is a *message that didn't arrive
   or didn't match* at one of those seams. Don't stare at the box that "looks
   fine" — follow the message. `grep` the upstream log, then the downstream
   log, then the store. The gap is the defect.

3. **Health endpoints are a pulse, not a verdict.** `200` and `{"status":"ok"}`
   only prove the process bound a socket. Read the *body*: `/v0/boundary` tells
   you what tier is live, `/v0/projects` tells you the head count, the ledger
   `HEAD` tells you the fold point. A box that returns `200` with an empty store
   is a lie the endpoint alone can't detect.

4. **Stale-state hygiene.** When behavior contradicts the code, suspect stale
   layers before suspecting logic: kill+restart the box, clear the build cache,
   re-probe the store. The temp-store `valoricd` on 56347 is not the real ledger
   — don't confuse the two. Verify on a hard reload / fresh `curl`.

5. **Verify cheap first, cumulative last (§23.1), at the box level.** `curl`
   the one endpoint you changed before `./verify.sh`. The cumulative gate is
   the expensive last check. A `curl -s http://127.0.0.1:4640/v0/projects` that
   returns the wrong head count is a cheaper, truer signal than a unit test
   that mocks the store.

6. **Log hygiene.** Tail, don't dump. `tail -f /private/tmp/valoricd.log`,
   `grep -E 'error|refusal|panic' /private/tmp/valoric_reflex_run.log`,
   `lsof -i :4640 -P -n` to confirm *which* box holds the port. A 200-line raw
   log dump in context is waste (§23.1); eight filtered lines is signal.

### 24.3 The refusal boundaries

- **Do not touch another project's box without naming it.** The reflex backend,
  omnigent, langflow, olloricd-on-56347 are not yours to restart casually — they
  belong to other surfaces. Read their logs; ask before restarting.
- **No box is certified by its source.** "The route handler looks right" is not
  "the route works." The evidence is the request → response → store diff, in
  that order.
- **A claim you could not observe is `NOT PROVEN`.** You did not watch the event
  land in `events.jsonl`? Then the append is not proven, regardless of the `200`.

The measure is the trace, not the sentence. Close the loop, read the feedback,
trust the bytes.

## 25. Web Version — the fastest path (user direction 2026-08-14)

The web version is not greenfield. Three repos hold the pieces:

| Repo | What it has | What it lacks |
|------|-------------|---------------|
| `valoric/` (Haxe) | Kernel (Ledger, Canonical, IR, Ops, Scale), UI components, design system, generation pipeline, corpus of full app documents | DOM renderer, SSR, WebGPU, WASM |
| `valoric-typescript/web/` (Scala.js) | Rust kernel → WASM (wasm-bindgen), DOM rendering, event sourcing, undo/redo, permissions, AI proposal gating | SEO, full IR model, design system, WebGPU |
| `valoric-typescript/core/` (Rust) | Kernel with WASM support, fold/coalesce/canonicalize/validate | — |

### The fastest path — extend Scala.js (it already has WASM + DOM)

1. **IR → DOM renderer** (Haxe, ~250 LOC) — walks the IR tree, emits DOM. stack→flex, grid→CSS grid, text→semantic tags, button/input/each/screen/img→their elements. This is the new GUI projection target. The IR already describes complete documents (the `bin/creations.json` corpus has studio, feed, gallery, menu, queue, stock, tracker, split, todos, sect/hero, sect/feat, sect/price — full app descriptions). The DOM renderer is a pure walk of this tree.
2. **SSR for SEO** (~120 LOC) — compile the IR → DOM renderer to Node.js, render IR to HTML string on the server. Add meta tags, JSON-LD structured data, sitemap. SEO comes free from SSR.
3. **Adopt the Haxe IR** as the document model in Scala.js (~80 LOC bridge) — compile Haxe IR to JS, import into the Scala.js project.
4. **WebGPU layer** (~200 LOC) — GPU rendering for canvas/motion effects (particles, shader transitions). Separate from the DOM renderer.
5. **Design system tokens** (~60 LOC) — map `ds/tokens.json` to CSS custom properties, apply in the DOM renderer.

### Why this order

- The Scala.js project already has the WASM kernel and DOM rendering — it's the fastest base.
- The IR → DOM renderer is the key new piece — it gives the Haxe workbench a DOM projection target.
- SSR gives SEO for free — the same IR → DOM walk produces HTML on the server.
- The kernel is already WASM (Rust) — no need to rewrite.
- WebGPU is a progressive enhancement for the motion layer, not the initial render.

### Alternative: Extend the Haxe workbench

Add IR → DOM + SSR to `valoric/`, keeping everything in Haxe. More aligned with "Haxe owns the GUI" but slower — no existing web infrastructure (WASM kernel, DOM rendering, build pipeline).

**Decision:** Extend Scala.js for speed. The Haxe IR is the source of truth for documents; the Scala.js project is the web seam.
