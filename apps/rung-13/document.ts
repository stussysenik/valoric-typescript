//! apps/rung-13/document.ts — the venue-13 document (openspec/changes/
//! venues, specs/apple/spec.md §1). A blank log folds, when the venue's
//! document builds, to one root (`rung13`) and a small working document:
//! two shapes, one label, two action declarations, and two intent
//! declarations as ordinary document nodes (`rung13/intent/fill`,
//! `rung13/intent/slide`). An intent declaration is document data: a named
//! action from the declared set (`rung13/action/<name>` nodes), a target
//! index into the registered target set (`TARGETS` — the registry law), an
//! argument drawn from the folded state (an `arg` node naming a document
//! path and the fields drawn from it), and a result set of document edits
//! (`edit` nodes naming the target path and the fields the act may write).
//! Everything the venue's surface cannot express is refused by name with
//! zero bytes (`venue13_*`, this venue's named list — REFUSALS.md).
//!
//! The fixture is the lane's contract: the gate, the build emit, and the
//! host all read it. One gesture, mark_open..mark_close, the same verbs a
//! point-verb edit uses; the caller owns the engine, the log owns the
//! memory.

import { LogEngine } from '../../ts/canvas/binding.ts';

/** The venue's root and its content namespaces. */
export const ROOT = 'rung13';
export const INTENT_NS = `${ROOT}/intent`;
export const ACTION_NS = `${ROOT}/action`;
export const ARG_NS = 'arg';
export const EDIT_NS = 'edit';

/** The registered target set — the intent surface serves these, and only
 * these (registry law: a target code outside this closed set refuses
 * `unregistered_source`). The Apple lane's intent metadata is served to the
 * Apple intents surface; no second target is registered by this venue. */
export const TARGETS = ['apple_intents'] as const;

/** The venue's named refusal paths, kept as a closed list for REFUSALS.md. */
export const REFUSAL_NAMES = [
  'venue13_intent_not_document_data',
  'venue13_unknown_action',
  'venue13_intent_arg_not_path',
  'venue13_act_out_of_scope',
  'venue13_second_model',
  'unregistered_source',
] as const;

/** One intent's declared parts: the argument paths and edit paths under
 * `rung13/intent/<slug>/` — the shapes the surface and the act share. The
 * fill intent's slug is `boost` (a fill is a boost of the shape's color);
 * both arguments ride slot 1 — the slot is carried in the path for
 * deterministic ordering, the target after it (`arg/<slot>/<target>`). */
export function intentParts(): { readonly args: readonly string[]; readonly edits: readonly string[] } {
  return {
    args: [
      `${INTENT_NS}/boost/arg/1/${ROOT}/shape/1`,
      `${INTENT_NS}/slide/arg/1/${ROOT}/shape/2`,
    ],
    edits: [
      `${INTENT_NS}/boost/edit/${ROOT}/shape/1`,
      `${INTENT_NS}/slide/edit/${ROOT}/shape/2`,
    ],
  };
}

/** Build the venue fixture on a blank log: ONE gesture (mark_open..
//! mark_close) that journals the root, two shapes, one label, the two action
//! declarations, and the two intent declarations with their argument and
//! edit nodes — the same verbs a point-verb edit uses, stamped with the
//! caller's clock. The boost argument draws the shape's `x` field (a value
//! the fold actually holds); the slide argument draws `x` from the second
//! shape. */
export function buildIntentDocument(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  engine.append(t, 'human', 'set', ROOT, { tag: 1 });
  engine.append(t, 'human', 'set', `${ACTION_NS}/fill`, { code: 1 });
  engine.append(t, 'human', 'set', `${ACTION_NS}/slide`, { code: 2 });
  engine.append(t, 'human', 'set', `${ROOT}/shape/1`, { tag: 2, x: 40, y: 40, w: 120, h: 80, fill: 0 });
  engine.append(t, 'human', 'set', `${ROOT}/shape/2`, { tag: 2, x: 40, y: 200, w: 120, h: 80, fill: 1 });
  engine.append(t, 'human', 'set', `${ROOT}/label/1`, { tag: 3, value: 0 });
  engine.append(t, 'human', 'set', `${INTENT_NS}/boost`, { action: 1, target: 0 });
  engine.append(t, 'human', 'set', `${INTENT_NS}/boost/arg/1/${ROOT}/shape/1`, { x: 0 });
  engine.append(t, 'human', 'set', `${INTENT_NS}/boost/edit/${ROOT}/shape/1`, { fill: 2 });
  engine.append(t, 'human', 'set', `${INTENT_NS}/slide`, { action: 2, target: 0 });
  engine.append(t, 'human', 'set', `${INTENT_NS}/slide/arg/1/${ROOT}/shape/2`, { x: 0 });
  engine.append(t, 'human', 'set', `${INTENT_NS}/slide/edit/${ROOT}/shape/2`, { x: 12 });
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** The gate's frozen fixture: an intent whose action is outside the declared
 * set — refused `venue13_unknown_action` by name, zero bytes. */
export function buildUnknownActionDocument(): string {
  const engine = new LogEngine();
  engine.append(1, 'human', 'mark_open', 'doc', {});
  engine.append(1, 'human', 'set', ROOT, { tag: 1 });
  engine.append(1, 'human', 'set', `${ROOT}/shape/1`, { tag: 2, x: 40, y: 40, w: 120, h: 80, fill: 0 });
  engine.append(1, 'human', 'set', `${INTENT_NS}/bogus`, { action: 9, target: 0 });
  engine.append(1, 'human', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();
  return log;
}

/** The gate's frozen fixture: an intent whose argument names no document
 * path — refused `venue13_intent_arg_not_path` by name, zero bytes. The
 * action is declared, so the gate reaches the argument check. */
export function buildBadArgDocument(): string {
  const engine = new LogEngine();
  engine.append(1, 'human', 'mark_open', 'doc', {});
  engine.append(1, 'human', 'set', ROOT, { tag: 1 });
  engine.append(1, 'human', 'set', `${ACTION_NS}/fill`, { code: 1 });
  engine.append(1, 'human', 'set', `${ROOT}/shape/1`, { tag: 2, x: 40, y: 40, w: 120, h: 80, fill: 0 });
  engine.append(1, 'human', 'set', `${INTENT_NS}/fill`, { action: 1, target: 0 });
  engine.append(1, 'human', 'set', `${INTENT_NS}/fill/arg/0/${ROOT}/shape/9`, { fill: 0 });
  engine.append(1, 'human', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();
  return log;
}

/** The gate's frozen fixture: an intent whose target code is outside the
 * registered set — refused `unregistered_source` by name, zero bytes. The
 * action is declared, so the gate reaches the target check. */
export function buildBadTargetDocument(): string {
  const engine = new LogEngine();
  engine.append(1, 'human', 'mark_open', 'doc', {});
  engine.append(1, 'human', 'set', ROOT, { tag: 1 });
  engine.append(1, 'human', 'set', `${ACTION_NS}/fill`, { code: 1 });
  engine.append(1, 'human', 'set', `${ROOT}/shape/1`, { tag: 2, x: 40, y: 40, w: 120, h: 80, fill: 0 });
  engine.append(1, 'human', 'set', `${INTENT_NS}/fill`, { action: 1, target: 5 });
  engine.append(1, 'human', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();
  return log;
}

/** The act's frozen fixture: an edit node targeting outside the venue root
 * (the target exists in the fold, so the surface gate admits it) — the act
 * refuses `venue13_act_out_of_scope` by name, zero bytes. */
export function buildOutOfScopeDocument(): string {
  const engine = new LogEngine();
  engine.append(1, 'human', 'mark_open', 'doc', {});
  engine.append(1, 'human', 'set', ROOT, { tag: 1 });
  engine.append(1, 'human', 'set', `${ACTION_NS}/fill`, { code: 1 });
  engine.append(1, 'human', 'set', `${ROOT}/shape/1`, { tag: 2, x: 40, y: 40, w: 120, h: 80, fill: 0 });
  engine.append(1, 'human', 'set', 'other/1', { tag: 5, value: 0 });
  engine.append(1, 'human', 'set', `${INTENT_NS}/fill`, { action: 1, target: 0 });
  engine.append(1, 'human', 'set', `${INTENT_NS}/fill/arg/0/${ROOT}/shape/1`, { fill: 0 });
  engine.append(1, 'human', 'set', `${INTENT_NS}/fill/edit/other/1`, { value: 1 });
  engine.append(1, 'human', 'mark_close', 'doc', {});
  const log = engine.events();
  engine.free();
  return log;
}
