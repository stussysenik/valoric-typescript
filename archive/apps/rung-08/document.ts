//! apps/rung-08/document.ts — the rung-08 corpus and the propose leg
//! (openspec/changes/rung-08, specs/roundtrip/spec.md §1–2). A person's
//! sentence names a whole app in the numeric IR; `proposeApp` turns it into
//! one typed golem op against a blank log — the frozen tape stands in when
//! no API key is present, so the loop is deterministic under node. A prompt
//! the model cannot map to typed ops is refused by name (`rung08_prose_only`)
//! with zero bytes; a proposal the grammar refuses is refused by its closed
//! name before any byte lands. Accepting journals ONE `w:"golem"` gesture
//! (mark_open..mark_close, the mvp law: a tree enters the log whole or not
//! at all). No LangGraph, no second document model — the loop is the raw
//! log + the closed grammar + the seam (T29's gate).

import { LogEngine, foldEvents, validateOpAgainstState, type Refusal } from '../../ts/canvas/binding.ts';
import { propose } from '../../ts/golem/index.ts';
import type { Op, State } from '../../ts/index.ts';

/** The corpus: prompts naming a whole app in the numeric IR — layout nodes,
 * at least one field, at most one wire, at most one motion (the counter's
 * expr tree is its wire and its clock: a Ref over `count.x` and a Clock
 * trigger). No text, no prose. */
export const COUNTER = 'a counter with one button that adds one';
export const RAMEN = 'a page for a ramen shop with the name, the hours, and three dishes with prices';
export const CORPUS = [COUNTER, RAMEN] as const;

/** A prompt no tape entry can map to typed ops — the prose-only refusal
 * path, exercised by the gate and the demo. */
export const PROSE_ONLY = 'a purple app with buttons that meow at the moon';

/** The accepted counter document's root — the emitted tree's root path. */
export const ROOT = 'count';

export interface ProposalOutcome {
  readonly accepted: boolean;
  readonly op: Op | null;
  readonly refusal: Refusal | null;
}

/** The propose leg: golem proposes against a blank log (frozen tape when no
 * API key), the closed grammar validates the op before any byte lands. A
 * refusal names the construct and appends zero bytes; the loop continues. */
export async function proposeApp(prompt: string): Promise<ProposalOutcome> {
  let op: Op;
  try {
    op = await propose(prompt, {});
  } catch {
    return { accepted: false, op: null, refusal: { rule: 'rung08_prose_only', path: prompt } };
  }
  const refusal = validateOpAgainstState({}, op);
  if (refusal !== null) {
    return { accepted: false, op, refusal };
  }
  return { accepted: true, op, refusal: null };
}

/** Accepts a validated proposal: ONE `w:"golem"` gesture on the caller's
 * engine — mark_open, one set per path, mark_close. The caller stamps the
 * clock; the engine owns the log. Returns null — an accept after validation
 * refuses nothing; the caller folds and gates once more if it wants. */
export function acceptProposal(engine: LogEngine, op: Op, t: number): null {
  engine.append(t, 'golem', 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    const setKeys = Object.keys(sets);
    const removeKeys = Object.keys(removes);
    if (setKeys.length > 0) engine.append(t, 'golem', 'set', path, sets);
    if (removeKeys.length > 0) engine.append(t, 'golem', 'remove', path, removes);
  }
  engine.append(t, 'golem', 'mark_close', 'doc', {});
  return null;
}

/** The document the accepted counter app is — a read of the log, never a
 * second model. */
export function acceptedState(engine: LogEngine): State {
  return foldEvents(engine.events());
}
