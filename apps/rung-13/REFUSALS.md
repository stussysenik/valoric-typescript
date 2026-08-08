# rung 13 — the Apple lane: refusals (named, never guessed)

`apps/rung-13/` is the venue-13 build lane (openspec/changes/venues,
specs/apple/spec.md). A refused act appends zero bytes and names the
construct; the document stays valid and replayable.

| Construct | Refusal | Where it fires |
|---|---|---|
| An intent declaration that is not a document node | `venue13_intent_not_document_data` | `surface.ts gateIntentDocument` — a node under `venue13/intent/` that is no declaration, argument, or edit; an act on an intent with no node in the fold; a write outside `venue13/**` |
| An action outside the declared set | `venue13_unknown_action` | `surface.ts gateIntentDocument` — the intent's `action` code has no `venue13/action/<name>` declaration (or is absent) |
| An argument that is not a document path | `venue13_intent_arg_not_path` | `surface.ts gateIntentDocument` — an arg node naming no target path, a target absent from the fold, or a drawn field absent from the target |
| An agent act that edits outside the intent's declared edits | `venue13_act_out_of_scope` | `runtime.ts act` — a declaration with zero result edits (nothing in scope to journal), or a declared edit targeting outside `venue13/**` |
| An intent surface holding a second model | `venue13_second_model` | by construction — `surface.ts` never folds and stores no state copy; `runtime.ts read()` IS the engine's fold; the host's only fold is the core's |
| Unregistered intent target | `unregistered_source` | registry law — `surface.ts gateIntentDocument` — the intent's `target` code is not in the registered set (`document.ts TARGETS` = `apple_intents`) |
| A rejected store write (shared seam law, sweep-7) | `persist_failed` | `runtime.ts persist` — every write incl. the boot seed (sweep-13 FINDING 1) goes through the seam; the in-memory log stays authoritative; the store keeps its last settled snapshot; the next persist retries |

## The round trip (the gate list)

1. The intent declaration folds to a grammar-valid state — ONE gesture, the
   same verbs a point-verb edit uses.
2. The emitted intent metadata is deterministic — identical state, identical
   bytes, twice — and a projection of the folded state: arguments named by
   document path, values drawn from the fold.
3. An agent act through the intent journals ONE gesture (`mark_open`..
   `mark_close`, `w:"golem"` — the agent writer, the same law a human drag
   faces); fold(events) equals the declared result; replay reproduces it.
4. The act is undoable across the DAG; undo restores the pre-act state, and
   the journaled undo survives a reload (the removal law).
5. Each refusal above is enforced by name and byte-neutral.
6. A reload replays byte-identically and boots clean (T23).

## NOT BUILT (named, said so)

- Swift tooling — the emitted metadata is data the OS speaks; intent
  definitions out, events in (T1; T24 extended). No Swift is written from
  this repo.
- A relay-bound device surface — the per-device intent surface on a bound
  relay is NOT PROVEN (venues open question 1, draft 0.8), not built.
- Any second intent target — the registered target set is the closed
  `apple_intents` (registry law); a new target would be `unregistered_source`.

## NOT BUILT (named, said so)

- Any Swift tooling — the emitted metadata is data the OS speaks (T1; T24
  extended); an actual App Intents/Shortcuts bridge would be a separate
  build lane on the sibling side, never written from this repo.
- A bound relay surface — the per-device intent surface on a live relay
  session stays `NOT PROVEN` (the venue serves its intents from its local
  copy; the shared log law is rung-07's, not re-proven here).

## NOT PROVEN (never claimed)

- The per-device intent surface on a device bound to the relay.
- The host page's visual verdict — the user's (law §9).
- Any real OS intent invocation — the metadata is emitted and journaled
  mechanically; Apple's runtime is not consulted.
