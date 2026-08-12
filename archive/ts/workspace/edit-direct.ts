//! ts/workspace/edit-direct.ts — the canvas direct-manipulation writer (edit
//! wave lane 2, openspec/changes/edit/specs/edit-direct). A drag on a placed
//! box journals `mark_open..set..mark_close` through the same
//! append→coalesce→commit path the pointing verb already uses — a projection
//! of the gesture seam, never a second writer. Every coordinate rounds at the
//! boundary (the integer log law); the frame law holds: a drag that would
//! place the box outside the frame refuses by name and appends zero bytes.

import type { State } from '../index.ts';
import type { Scene } from '../canvas/render.ts';
import { hitBox } from '../canvas/render.ts';

export const DIRECT_REFUSALS = {
  unknownPath: 'edit_direct_unknown_path',
  outOfFrame: 'edit_direct_out_of_frame',
} as const;

export interface DirectRefusal {
  readonly rule: string;
  readonly path: string;
}

/** The append sink the shell wires to the core binding — the gesture seam's
 * own shape (ts/canvas/gesture.ts), so a drag here IS a gesture there. */
export type DirectAppend = (
  kind: 'mark_open' | 'set' | 'mark_close',
  path: string,
  fields: Readonly<Record<string, number>>,
) => void;

/** Which fields the drag writes: a move-drag `{x,y}`, a resize-drag `{w,h}`. */
export type DirectFieldsFor = (x: number, y: number) => Readonly<Record<string, number>>;

/** Called once the drag closes with marks — the shell coalesces and commits there. */
export type DirectClose = () => void;

/** The frame law: whether the coordinate stays inside the device frame. The
 * shell wires the frame's inner bounds; a drag that would leave them refuses. */
export type DirectInFrame = (x: number, y: number) => boolean;

const round = (n: number): number => Math.round(n);

/** The placed box under the pointer, or null — the shell resolves the drag's
 * target through this ONE hit seam (renderScene/hitBox), so the pointer verb
 * and the edit writer cannot disagree about what is draggable. */
export function directTarget(state: State, scene: Scene, x: number, y: number): string | null {
  const hit = hitBox(scene, x, y);
  if (hit === null) return null;
  return state[hit.path] !== undefined ? hit.path : null;
}

/** The direct-manipulation writer: the same three-message journaling law as
 * Gesture, plus the lane's two named refusals — a drag with no placed box
 * (`edit_direct_unknown_path`) and a drag that would leave the frame
 * (`edit_direct_out_of_frame`) — both appended before any byte lands, so a
 * refused drag is byte-neutral by construction. */
export class DirectDrag {
  private active = false;
  private path: string | null = null;
  private refusal: DirectRefusal | null = null;

  private readonly append: DirectAppend;
  private readonly fieldsFor: DirectFieldsFor;
  private readonly close: DirectClose;
  private readonly inFrame: DirectInFrame;

  public constructor(
    append: DirectAppend,
    fieldsFor: DirectFieldsFor,
    close: DirectClose,
    inFrame: DirectInFrame,
  ) {
    this.append = append;
    this.fieldsFor = fieldsFor;
    this.close = close;
    this.inFrame = inFrame;
  }

  /** The named refusal of the last refused gesture, or null. */
  public lastRefusal(): DirectRefusal | null {
    return this.refusal;
  }

  /** Open a drag on a placed box. A null target (no placed box) or a target
   * outside the frame refuses by name and journals nothing. */
  public down(path: string | null, x: number, y: number): void {
    this.refusal = null;
    if (path === null) {
      this.refusal = { rule: DIRECT_REFUSALS.unknownPath, path: '' };
      return;
    }
    const rx = round(x);
    const ry = round(y);
    if (!this.inFrame(rx, ry)) {
      this.refusal = { rule: DIRECT_REFUSALS.outOfFrame, path };
      return;
    }
    this.active = true;
    this.path = path;
    this.append('mark_open', path, {});
    this.append('set', path, this.fieldsFor(rx, ry));
  }

  /** A move that would place the box outside the frame refuses by name and
   * appends zero bytes — the box stays at its last in-frame position. */
  public move(x: number, y: number): void {
    if (!this.active || this.path === null) return;
    const rx = round(x);
    const ry = round(y);
    if (!this.inFrame(rx, ry)) {
      this.refusal = { rule: DIRECT_REFUSALS.outOfFrame, path: this.path };
      return;
    }
    this.append('set', this.path, this.fieldsFor(rx, ry));
  }

  /** Pointer-up or pointer-cancel: the drag still closes with marks and yields one op. */
  public up(): void {
    if (!this.active || this.path === null) return;
    this.append('mark_close', this.path, {});
    this.active = false;
    this.path = null;
    this.close();
  }
}
