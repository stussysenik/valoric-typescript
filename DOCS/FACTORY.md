# The Factory

How this repo is built. `CLAUDE.md` is the law — what must be true. This file is the
mechanism — how the law is executed and how to verify it was. Where they disagree,
`CLAUDE.md` wins and this file is the bug.

The product direction is locked in `DOCS/VISION-LOCK.md`. Every work order reads it
before choosing a language, dependency, fork, surface, or generated target. A work order
that cannot trace its outcome to that lock is scope drift and is refused.

Inherited from `~/Desktop/valoric/DOCS/FACTORY.md`, which stays the authority for the
Haxe tree. Only the parts that survive the language change are restated here; nothing
was invented for this file.

## The one-paragraph version

Built by a loop of four roles working from disk, not from memory. A **scholar** reads
sources and writes evidence. A **teacher** turns evidence into one spec. A **student**
implements exactly one approved spec. The **user** holds every creative and one-way-door
decision and is the only one who promotes a decision to `agreed`. Each pass writes its
result to disk before it ends, so the next pass resumes from files alone.

## The records

| Record | Answers | Written by |
|---|---|---|
| `CLAUDE.md` | What must be true | user + teacher |
| `DOCS/DECISIONS.md` | Who decided what, when, at what confidence | any role; **only the user** promotes to `agreed` |
| `DOCS/READINGS.md` | What evidence a claim rests on | scholar |
| `openspec/changes/*/` | What exactly gets built | teacher |
| `tasks/corpus/` | What the loop learned, with rewards (gate result, named refusals, user verdict) and the mechanism each reveal changes | every pass (`generation` \| `reveal`) |
| `tasks/state.json` | Where the build stands right now | every pass |
| `tasks/session.log` | What happened, in order | every pass |

One commit per completed unit, one new `session.log` line per commit. That is what makes
narrative → diff and diff → narrative total, with no index to maintain.

## The trace

Any line of code answers "why do you exist?" by walking backwards:

```
line of code
  → the task in openspec/changes/<change>/tasks.md that required it
  → the requirement in that change's specs/
  → the proposal that framed it
  → the DECISIONS.md entry the proposal cites
  → the READINGS.md entry that decision rests on
  → the source itself
```

**A claim with no reachable source is a defect**, not a style problem. An honest gap is a
record; a confident gap is a lie.

### Vision trace

Product work additionally walks through the vision lock:

```text
vision lock -> decision -> product/project spec -> task -> gate -> artifact -> review
```

The factory may prepare a ticket automatically, but it must not silently promote a
decision, fork an upstream, publish an artifact, or change billing and permissions.

## The roles

Never mixed in one session. Mixing them is how specs acquire implementation bias and
implementations acquire scope.

- **Scholar** — reads sources, writes `READINGS.md`: source, mechanism-level takeaway,
  spec-impact line. No opinions without a source. No spec text.
- **Teacher** — brainstorm → converge → write ONE spec under `openspec/changes/`. Zero
  implementation code.
- **Student** — implements exactly one approved spec. If the spec is ambiguous, stop and
  flag it. Ambiguity is a bug in the spec, fixed there, never improvised around.
- **User** — product shape, the face, pricing, brand, every one-way door. Promotes
  decisions to `agreed`. Runs the live visual review. Merges.

## The generation model: spec → synthesize → prove → maintain

Mirrors the Lean model (de Moura, Peterman Pod 2026-08-10). The factory does not
generate code from a prompt alone — it generates an *implementation that meets a
specification*, with the gate as the proof:

1. **Spec.** The IR / grammar / event-log is the specification. A naive implementation
   is itself a valid spec ("write the slow correct version; the factory optimizes +
   proves equivalence").
2. **Synthesize.** The generation pipeline (brief → IR → Haxe projection → target)
   emits an implementation. The Haxe IR is always emitted first — it is the readable,
   auditable artifact a builder can read before any target runtime is chosen.
3. **Prove.** The gate scripts check the implementation against the spec. A proof
   covers all cases; tests cover the unformalizable residual (latency, feel, gaps).
   Proof checking is type checking — the Rust fold + gate scripts are the small,
   deterministic, trustable kernel. Everything above them is regenerable.
4. **Maintain.** When the spec changes, the AI regenerates the implementation *and*
   the proof together. Proof maintenance is the factory's job, automated, not a manual
   tax on the builder. This is what makes formal-quality output affordable at generation
   speed.

The kernel that checks proofs is small and trustable. Everything above it — targets,
projections, surfaces — is a regenerable output. A target change never rewrites the spec.

## Gates

A gate is a script that exits non-zero, not a sentence that says "done".

```sh
./verify.sh          # cumulative suite
pnpm check           # oxlint + tsc --noEmit, both at zero
cargo test && cargo clippy -- -D warnings
```

Two rules that keep gates honest:

- **A gate that only passes because a sentence exists is a defective gate.** Fix the
  gate before the surface.
- **Gates print what they did *not* prove.** A green gate beside an honest `NOT PROVEN`
  line is worth more than one that implies more than it tested.

**No visual gate is ever self-certified.** An agent may build the surface, serve it, and
stop — never assert that it looks right.

### Default verification boundary

The factory does not open GUIs, call Chrome DevTools MCP, run browser automation, serve
pages for inspection, or capture screenshots by default. Those actions require an
explicit user request in the current session. Every implementation task must instead
close with a headless deterministic gate: unit tests, pure integration tests, type
checks, lint, replay/convergence properties, or byte-identical artifact assertions.
Visual and browser evidence is a user-review artifact and is marked `NOT RUN` until
requested.

### Implementation-ready specs

Every new change is implementation-ready before a student starts. Its spec must name
the user outcome, canonical state, boundaries, refusal cases, deterministic scenarios,
and non-goals. Its tasks must be independently owned, one-slice sized, and each task
must include an exact headless `Verify:` command. A missing scenario, missing refusal,
ambiguous ownership, or GUI-only gate is a spec defect; the student stops and the
teacher repairs the spec instead of improvising.

## The queue and the sittings

`tasks/state.json` carries two lists and they are not the same kind of thing.

- **`next`** — only units an agent can actually close. Never a place to leave a question.
- **`parked`** — what is open to the user, filed by **sitting**: `DEVICE` (a binary on
  the user's machine), `REVIEW` (eyes on a served surface), `DECIDE` (a `DECISIONS.md`
  promotion), `SCHOLAR` (sources a human must consume). The registry is closed; a fifth
  sitting is added by decision.

A verdict is written down once, with its date, and re-read by the next session.
Re-deriving a settled verdict is how a queue turns into a stream of questions.

## Standing bars

- **Professional tool, not a hobbyist toy.** "It's early" is not a defense.
- **Face Law** governs every surface string, density value, and palette choice.
- **Surgical minimalism.** Every line justified or absent.
- **Determinism.** Meaning comes from grammar and compositional semantics. The model
  proposes; the type system disposes.
- **One session, one budget.** A session's cumulative effort is hard-capped at
  **150k tokens** (user rule, 2026-08-07). If a slice threatens the cap, STOP and
  decompose — split the change into more steps, never push to completion. Overreach
  burns the user's usage; stopping early and splitting is always cheaper.

## Failure modes this system is built against

| Failure | The mechanism that prevents it |
|---|---|
| Work lost when a session ends or compacts | Every unit is resumable from disk alone |
| A decision quietly reversed | `DECISIONS.md` status + user-only promotion |
| A confident claim with no source | `READINGS.md` citation requirement |
| A spec only its author can implement | Specs are self-contained; ambiguity is a spec bug |
| A green board that doesn't match reality | Gates print their own gaps |
| A 200-file diff nobody can review | One commit per unit, one `session.log` line each |
| An agent asserting the face looks right | No visual gate is self-certifiable |
| The same verdict re-derived every session | Verdicts written to disk with a date |
| A lesson dies with the session | Reveals journaled with a named mechanism; prose-only learning is a defect (`CLAUDE.md` §15) |
