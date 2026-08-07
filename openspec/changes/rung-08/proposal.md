# Proposal: rung-08 — agent-built app from a prompt, the decent state

> **Status:** proposed 2026-08-07.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — September; the decent
> state = rung 08 green: the factory's first full loop, prompt → document →
> shipped app, proven on disk.
> **Language:** TypeScript + the closed Rust core — no new language (T1 agreed).
> **Depends on:** golem (closed — typed proposals, byte-neutral refusal),
> grammar gate (closed), mvp Aspect accept/refuse loop (closed), launch-loop
> journey (closed), emit-react + publish (closed), rungs 01–03 (closed).

## Why

Every rung before this one hands the person a tool and watches them use it.
Rung 08 is the claim the ladder exists for: **a person types a sentence and
the factory ships an app.** Golem already proposes typed ops; the Aspect dock
already accepts or refuses them; the launch journey already walks prompt →
preview → publish → reopen. What is not yet proven is the whole thing aimed
at one document at once: a prompt whose proposal is the *entire* app — not an
edit to an existing one.

This rung is also T29's falsification point, by decision. The agent stack is
gated: LangGraph-js enters *only if* this rung's red test proves the raw
log + FSM + Effect-seam discipline cannot hold a multi-step propose /
accept / refuse orchestration. The rung is that test, and its record must
say which way the gate went.

## Strongest objection

Every rung before this one hands the person a tool and watches them use it.
The claim the ladder exists for — a person types a sentence and the factory
ships an app — is not proven until one prompt proposes the *entire* app at
once, not an edit to an existing document. Golem proposes typed ops and the
launch journey walks prompt → preview → publish → reopen, but the whole
thing has never been aimed at one document in one loop.

## NOT PROVEN

- **T29's gate outcome** — whether raw log + FSM + Effect-seam discipline
  holds a multi-step propose / accept / refuse orchestration; LangGraph-js
  enters only if the rung's red test proves it does not.
- **The served artifact's visual verdict** — the face is the user's (Face
  Law, §9); a green gate beside an honest `NOT PROVEN` line is worth more
  than one that implies it tested what it did not.

## What it is

`apps/rung-08/` — the golem-built app demo: a prompt corpus, a propose →
validate → accept | refuse loop, a deterministic emit, a served artifact,
and a reopen that folds to the same bytes.

1. **prompt** — a small corpus of prompts, each naming a whole app in the
   numeric IR (layout, fields, at most one wire, at most one motion — all
   three verbs, no text).
2. **propose** — golem's `propose` against the blank log; the frozen tape
   when no API key is present, so the loop is deterministic under node.
3. **validate** — the proposal passes the closed grammar gate before any
   byte is appended (`validateState` null).
4. **accept | refuse** — one gesture per proposal (mvp law: a tree enters
   the log whole or not at all); a refusal changes zero bytes and names the
   construct; an accept journals `w:"golem"` and folds grammar-valid.
5. **emit** — `emitReactFiles` over the folded state; identical state →
   identical bytes.
6. **reopen** — reload replays byte-identically and boots clean (T23).

The clock is supplied, never read (surface.rs law). The loop is
replay-stable: undo/redo live in the DAG across the accept.

## What it refuses

- **No LangGraph/LangChain.** The rung is built on the gated discipline —
  golem propose, grammar validate, `journalOp`, the Aspect accept/refuse.
  If the red test proves that discipline insufficient, the rung records
  `rung08_langgraph_required` and T29's gate opens — it does not pre-install.
- **A refused proposal is a named outcome, not a failure.** Zero bytes,
  refusal name, loop continues.
- **No prose proposals.** The model's output must parse as typed ops;
  anything else is refused by name (`rung08_prose_only`).
- **No partial accepts.** The loop accepts or refuses the whole proposal —
  a half-app is not a document (mvp's wrong_arity lesson).
- **No second document.** The prompt-built app is the same log the emit
  reads; no second model of the app anywhere in the tree.
- **No import, no server.** Rungs 04 and 07+.

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-rung-08.ts` fails red
first, then proves: a prompt yields a whole-app proposal; a refused proposal
changes zero bytes and is named; an accepted proposal journals one gesture
and folds grammar-valid; emit is deterministic; reload replays
byte-identically and boots clean; undo/redo survive the accept.

## Open questions

None. The rung is specified below; the demo's visual verdict is the user's
(Face Law).

## What closes it

1. `apps/rung-08/` ships: the prompt corpus, the propose/accept/refuse
   loop, the deterministic emit, the host page, the refusal list, the
   gate leg.
2. `ts/test-rung-08.ts` is the red-first gate; the T29 record states
   which way the discipline gate went.
3. The browser probe (prompt → propose → refuse → accept → emitted app
   runs → reload replays) is session evidence; the verdict stays the
   user's.
4. The rung leg is delivered to PM-01, who wires it into `verify.sh`
   (PROTOCOL §3) with `PROVED: rung 08 —` quoted.
