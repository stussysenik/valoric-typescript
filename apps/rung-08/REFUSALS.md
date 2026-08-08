# rung-08 refusals — the agent-built app, and what it refuses

The falsifiable claim (openspec/changes/rung-08/specs/roundtrip/spec.md): **a
person types a sentence and the factory ships an app — a prompt becomes a
whole-app document through golem's typed proposals; a refused proposal changes
no byte and names the construct; an accepted proposal journals one gesture,
folds grammar-valid, emits deterministically, and reopens byte-identical.**
This rung is T29's falsification point: if the raw log + FSM + seam discipline
cannot hold the propose → validate → accept | refuse loop, the rung refuses
it and names `rung08_langgraph_required` — it never pre-installs.

A refused act appends zero bytes and names the construct. The list below is
the complete set this rung recognizes; nothing else is refused by name.

| Construct | Refusal |
|---|---|
| A prompt the model cannot map to typed ops (no tape entry, no API key) | `rung08_prose_only` |
| The store rejects the persist write (disk full, quota, io) | `persist_failed` — the in-memory log stays authoritative, the store keeps its last settled snapshot, the next settle point retries |
| A proposal that violates the closed grammar (orphan refs, wrong arity, invalid clock, …) | the core's named grammar refusal (`orphan_node`, `wrong_arity`, `invalid_motion_at`, …) |
| The loop tries to accept a partial app (half a document) | `rung08_partial_accept` — never: an accept is one whole gesture or nothing (mvp law) |
| A replay that cannot fold | the named refusal of the first refusing op; the valid prefix boots (T23) |
| The discipline cannot hold the loop | `rung08_langgraph_required` — T29's gate opens; never pre-installed |
| A corrupt log at boot | a corrupt complete line refuses `corrupt_log_line` at the load boundary — boot never throws, zero bytes; a replay that cannot fold is the first refusing op's name — the valid prefix boots (T23) |

## What this rung is

- One document: the accepted proposal is the whole app — the counter prompt
  names layout (`count`), a field (`x`), the wire verb (an expression ref
  over `count.x`), and the motion verb (the clock) in the numeric IR. No
  text, no prose, no second document model anywhere in the tree.
- One loop: propose (golem, frozen tape when no API key) → validate (the
  closed grammar, before any byte) → accept | refuse. An accept journals ONE
  `w:"golem"` gesture (mark_open..mark_close — the mvp law: a tree enters the
  log whole or not at all) and folds grammar-valid.
- One emit: `emitReactFiles` over the folded state — identical state →
  identical bytes; the emitted app is a read of `fold(events)` through the
  runtime, never a UI-local shadow.
- One reopen: reload replays the store's canonical bytes byte-identically,
  rebuilds the DAG, and boots clean (T23); undo/redo live in the DAG across
  the accept.

## What this rung is not

- Not the visual verdict. The face is the user's (CLAUDE.md §5, §9).
- Not a live-API leg. No API key ships; golem runs the frozen tape.
- Not LangGraph/LangChain. The rung is built on the gated discipline; the
  T29 record in this rung's gate says which way the discipline gate went.
- Not an import, not a server, not accounts. Those rungs own their verbs.
- Not a latency claim. The gate proves integrity, not time-to-preview.

## NOT PROVEN

- The visual verdict — the user's, per Face Law; nothing here self-certifies.
- A live-model propose — tape only in this demo; the live leg is the golem
  seam's territory, measured separately (openspec/changes/golem).
- Anything the session's browser probe could not assert — the probe's
  findings are recorded as session evidence, and what it could not reach
  stays listed here.
