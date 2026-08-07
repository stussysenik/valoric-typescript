//! apps/rung-08/propose.ts — the propose leg (rung-08 task 2.1). One prompt
//! against the blank log: golem's `propose` with no API key falls back to
//! the frozen tape, so the same prompt yields the same typed Op, byte for
//! byte, under node. A prompt the model cannot map to typed ops is refused
//! by name (`rung08_prose_only`) — zero bytes, the loop continues (spec §1).

import { propose } from '../../ts/golem/index.ts';
import type { Op, State } from '../../ts/index.ts';

export type ProposeOutcome =
  | { readonly kind: 'proposal'; readonly op: Op }
  | { readonly kind: 'refused'; readonly rule: string; readonly path: string };

/** Propose a whole-app document against the blank log. The frozen tape is
 * the model when no API key is present (deterministic under node). */
export async function proposeApp(prompt: string, current: State = {}): Promise<ProposeOutcome> {
  try {
    const op = await propose(prompt, current);
    return { kind: 'proposal', op };
  } catch {
    return { kind: 'refused', rule: 'rung08_prose_only', path: prompt };
  }
}
