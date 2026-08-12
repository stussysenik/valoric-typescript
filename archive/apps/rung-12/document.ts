//! apps/rung-12/document.ts — the game scene document (openspec/changes/rung-12,
//! specs/game/spec.md §1). A blank log folds, when the rung's document builds,
//! to one root (`rung12`) and a small game scene over what already exists:
//! boxes, the `expr/clock` node, and motion tokens from the closed easing set.
//! No sprite, physics, audio, or scene node exists in the document — a kind
//! only a game needs is refused by name (`game_only_kind`) with zero bytes,
//! and physics stays refused: motion is the closed easing set, never a
//! simulation (`rung12_physics`). The scene is ordinary document data: one
//! gesture, mark_open..mark_close, the same verbs a point-verb edit uses.

import type { LogEngine, Refusal } from '../../ts/canvas/binding.ts';

/** The rung's root and the scene's two boxes. */
export const ROOT = 'rung12';
export const BOX_1 = `${ROOT}/box/1`;
export const BOX_2 = `${ROOT}/box/2`;
export const INPUT = `${ROOT}/input`;
export const CLOCK = 'expr/clock';

/** Node-kind field names that only a game would need — the boundary the rung
 * refuses by name: a node carrying one of these is not document data. */
export const GAME_ONLY_FIELDS = ['sprite', 'physics', 'audio', 'scene', 'collider'] as const;

/** Node-kind path segments that only a game would need (spec §1: "no sprite,
 * physics, audio, or scene node"). A path whose kind segment is one of these
 * — `sprite/hero`, `rung12/sprite/hero`, `physics/body` — is refused
 * `game_only_kind` by name, wherever it sits. */
export const GAME_ONLY_KINDS = ['sprite', 'physics', 'audio', 'scene'] as const;

/** The closed easing set (grammar law): 0 linear, 1 ease_in, 2 ease_out,
 * 3 ease_in_out. A motion with any other curve is not the closed set. */
export const CLOSED_CURVES = [0, 1, 2, 3] as const;

/** The seam's judgment of one node's fields against the closed set. */
export interface KindGate {
  readonly refusal: Refusal | null;
}

/** The game-only-kind gate: a node under the rung root carrying a field that
 * only a game needs is refused `game_only_kind` by name; a motion token with a
 * curve outside the closed easing set is refused `rung12_physics`. Byte-
 * neutral: the caller appends nothing on a refusal. */
export function gateKinds(state: Readonly<Record<string, Readonly<Record<string, number>>>>): KindGate {
  for (const path of Object.keys(state).toSorted()) {
    const fields = state[path] ?? {};
    const bare = path.startsWith('motion:') ? path.slice('motion:'.length) : path;
    const segments = bare.split('/');
    const kind = segments[0] === ROOT ? segments[1] : segments[0];
    if (kind !== undefined && (GAME_ONLY_KINDS as readonly string[]).includes(kind)) {
      return { refusal: { rule: 'game_only_kind', path } };
    }
    const underRoot = path.startsWith(`${ROOT}/`) || path.startsWith(`motion:${ROOT}/`);
    if (!underRoot) continue;
    for (const gameOnlyField of GAME_ONLY_FIELDS) {
      if (fields[gameOnlyField] !== undefined) {
        return { refusal: { rule: 'game_only_kind', path } };
      }
    }
    if (path.startsWith('motion:') && fields['active'] === 1) {
      const curve = fields['curve'];
      if (curve !== undefined && !CLOSED_CURVES.includes(curve as (typeof CLOSED_CURVES)[number])) {
        return { refusal: { rule: 'rung12_physics', path } };
      }
    }
  }
  return { refusal: null };
}

/** Build the game scene on a blank log: ONE gesture (mark_open..mark_close)
 * that journals the root, two boxes, the clock, and one motion token — the
 * same verbs a point-verb edit uses, stamped with the caller's clock. The
 * caller owns the engine; the log owns the memory. */
export function buildGameDocument(engine: LogEngine, t: number): void {
  engine.append(t, 'human', 'mark_open', ROOT, {});
  engine.append(t, 'human', 'set', ROOT, { tag: 0, x: 0, y: 0, w: 640, h: 480 });
  engine.append(t, 'human', 'set', BOX_1, { tag: 1, x: 40, y: 40, w: 120, h: 80 });
  engine.append(t, 'human', 'set', BOX_2, { tag: 2, x: 40, y: 200, w: 120, h: 80 });
  engine.append(t, 'human', 'set', CLOCK, { kind: 3, value: 0 });
  engine.append(t, 'human', 'set', 'motion:rung12/box/1.x', { active: 1, start: 40, end: 320, duration: 1000, curve: 0, at: 0 });
  engine.append(t, 'human', 'mark_close', ROOT, {});
}
