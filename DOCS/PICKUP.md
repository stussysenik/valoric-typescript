# PICKUP — how a fresh session starts

Written 2026-08-02. If you have just opened this repo with no memory of the last session,
read this file and nothing else first. It tells you where the build stands, what to build
next, and which questions are not yours to answer.

Conversation history is assumed lost. Disk is the only memory (`CLAUDE.md` §8).

---

## The five-minute start

1. **`tasks/state.json`** — where the build stands right now. `next` is the queue; it
   only ever contains units an agent can actually close.
1b. **`tasks/corpus/` + the last lessons delta** — what the tree has learned since your
   last session. Read it before acting: acting without reading is guessing
   (`CLAUDE.md` §15).
2. **`openspec/changes/<change>/tasks.md`** — the numbered work for the change named in
   `next`. Every task carries its own gate.
3. **`./verify.sh`** — run it before you believe anything. It exits non-zero on failure
   and prints what it did *not* prove.
4. Build one task. Close it only when its gate exits 0.
5. Run `pnpm factory close <change> <unique task text>`; it runs the task's declared gate
   and updates the checklist, `tasks/state.json`, `tasks/session.log`, and
   `tasks/SESSION.json`. It never promotes decisions or approves the face. When the
   slice's gates are green on a settled tree, commit it (T45, rule 4).

For parallel launch work, read `DOCS/LAUNCH-FACTORY.md` and provision a packet from
`tasks/protocol.ts` before claiming files. A packet is ready only when its dependencies
are complete; its report must separate `PROVEN` from `NOT PROVEN`.

That is the whole loop. Everything below is context for when it is not obvious.

## The release chain — every change is already specified

Each row is a directory under `openspec/changes/` holding a `proposal.md` (why, what,
what it refuses, open questions with confidence), a `specs/*/spec.md` (requirements with
GIVEN/WHEN/THEN scenarios), and a `tasks.md` (numbered work, one gate each). A session
picks one row and builds it.

| Release | Change | What becomes true | The gate that matters |
|---|---|---|---|
| v0.1.0 | `ledger` | The log holds. Fold, ops, version DAG, canonical format, timing, 36k capacity. | ✅ closed 2026-08-02 |
| v0.2.0 | `canvas` | Pointing. The first face. | The shell holds no document state, proved by grep |
| v0.3.0 | `verbs` | Wiring and motion join pointing. | **No bridge, no sync, no export exists** — proved by absence |
| v0.4.0 | `expr` | Layout rules and motion curves are expression trees in the log. | An expression round-trips **and the v0.1.0 format still parses** |
| v0.5.0 | `emit-react` | The document becomes a running React app. | Undo crosses the import boundary |
| v0.6.0 | `emit-flutter` | The same document drives a Flutter app. | `core/` knows neither target — the release that can say no |
| v0.7.0 | `golem` | A model proposes; the grammar refuses by name. | A refused proposal is byte-neutral; the rejection rate is printed |
| v1.0.0 | — | Format frozen. Offline convergence under a property test. | `DOCS/ROADMAP.md` |

Dates for each are in `DOCS/ROADMAP.md`. **A date slips before a gate does.**

## The one idea that makes the chain make sense

The panels are not five features. They are five views of one intermediate
representation — a typed expression graph living in the log as ordinary document data.
Pointing, wiring, describing motion, generating with a model, emitting an app: each is a
different projection of the same graph. That is why they compose instead of integrating,
and it is why `emit-flutter` exists — **React alone cannot prove the middle is an IR**,
because the IR could be a thin wrapper over JSX and no gate would notice. A second
widget model, a second layout algebra, a second runtime is the only honest test.

## What you decide and what you do not

You decide: how to implement an approved spec. Nothing else.

You do **not** decide: what the product is, what it is called, what it looks like, which
model, what gets promoted to `agreed`. Those are the user's, and they are filed in
`tasks/state.json` under `parked` by **sitting**:

- `DECIDE` — a `DOCS/DECISIONS.md` promotion. Only the user promotes.
- `REVIEW` — eyes on a served surface. **No visual gate is ever self-certified.**
- `DEVICE` — something needing a binary on the user's machine.
- `SCHOLAR` — sources a human must read.

If a spec is ambiguous, **stop and flag it**. Ambiguity is a bug in the spec, fixed in
the spec, never improvised around in code.

## The five rules that catch the most mistakes

1. **A tick is a claim.** Never build on a `- [x]` you did not watch pass. Grep for the
   identifier the task names; if it is missing, un-tick the box with the evidence inline.
   Tick only what you just saw print.
2. **A gate that passes because a sentence exists is a defective gate.** Fix the gate
   before the surface. *(This bit us once already: `verify.sh` skipped the whole
   TypeScript leg for a release because its glob could not see `ts/index.ts` — see
   `DOCS/DECISIONS.md` T9.)*
3. **Gates print what they did not prove.** A green beside an honest `NOT PROVEN` line
   beats a green that implies more than it tested.
4. **Commit your finished slice.** When a phase's gates exit 0 on a settled
   tree, the agent commits it automatically (T45, `DOCS/GIT-PROTOCOL.md`) —
   one conventional commit at close; the tree is never left dirty with
   finished work. In-flight churn and red gates are never committed.
5. **Nothing load-bearing lives in chat.** Every verdict, direction, and open question
   goes to disk the same session, dated.

## Where each question is already answered

| Question | File |
|---|---|
| What must be true? | `CLAUDE.md` |
| How is it built and verified? | `DOCS/FACTORY.md` |
| How does an artisan session execute? | `DOCS/EXECUTION-STYLE.md` |
| What are we pointing at? | `DOCS/VISION.md` |
| What can a person actually do? | `DOCS/PRODUCT.md` + `DOCS/PRODUCT-FULL.md` |
| When, and behind which gate? | `DOCS/ROADMAP.md` |
| Who decided what, at what confidence? | `DOCS/DECISIONS.md` |
| How does a third party parse the log? | `DOCS/FORMAT.md` |
| Where does the build stand? | `tasks/state.json` |
| What happened, in order? | `tasks/session.log` |
| What colors, sizes, spacing? | `DESIGN.md` + `ts/design/tokens.ts` |
| What apps, which order? | `DOCS/APP-LADDER.md` |
| How does the generative loop work? | `DOCS/GENERATIVE-LOOP.md` |
| What did the loop learn? | `tasks/corpus/` + `openspec/changes/agentic-loop/` |
| What is the product strategy? | `DOCS/PRODUCT-STRATEGY.md` |
| How do parallel agents work? | `DOCS/LAUNCH-FACTORY.md` |

## The factory command

Use `pnpm factory status <change>` to list unchecked tasks. Use
`pnpm factory close <change> <unique task text>` only after implementation is ready.
The selector must match exactly one unchecked checkbox and the task must declare a nearby
`Verify:` command. A failed gate is byte-neutral; visual review and user decisions remain
parked sittings.
