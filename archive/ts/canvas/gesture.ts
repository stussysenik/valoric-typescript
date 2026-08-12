//! tasks.md §3 — the pointing verb, as a pure state machine.
//!
//! The gesture owns nothing: it receives an `append` sink (wired to the binding's
//! LogEngine) and a `close` callback (wired to coalesce → commit). Every coordinate
//! is rounded here — the boundary between pointer pixels and the integer log.

export type Kind = 'mark_open' | 'set' | 'mark_close';

/** Append sink the shell wires to the core binding. `t` and `w` are injected by the sink. */
export type Append = (
  kind: Kind,
  path: string,
  fields: Readonly<Record<string, number>>,
) => void;

/** Which fields a move writes. Move-drag writes `{x,y}`; create-drag writes `{x,y,w,h}`. */
export type FieldsFor = (x: number, y: number) => Readonly<Record<string, number>>;

/** Called once the gesture closes with marks — the shell coalesces and commits there. */
export type Close = (path: string) => void;

/** Release-settle animator (task 5.1 `springDamper` wiring). On pointer-up the
 * gesture hands the release position + velocity to `settle`, which animates the
 * box to rest (emitting `set` ops via `step`, one per frame, rendering through
 * `onFrame`) and calls `done` when settled — only then does the gesture close
 * with marks. When omitted, `up()` closes on the same tick (the test contract). */
export type Settle = (
  from: { x: number; y: number },
  velocity: { x: number; y: number },
  step: (x: number, y: number) => void,
  done: () => void,
) => void;

const round = (n: number): number => Math.round(n);

export class Gesture {
  private active = false;
  private path: string | null = null;
  private lastX = 0;
  private lastY = 0;
  private velX = 0;
  private velY = 0;

  private readonly append: Append;
  private readonly fieldsFor: FieldsFor;
  private readonly close: Close;
  private readonly settle: Settle | null;
  private readonly onFrame: (() => void) | null;

  public constructor(
    append: Append,
    fieldsFor: FieldsFor,
    close: Close,
    settle: Settle | null = null,
    onFrame: (() => void) | null = null,
  ) {
    this.append = append;
    this.fieldsFor = fieldsFor;
    this.close = close;
    this.settle = settle;
    this.onFrame = onFrame;
  }

  public down(path: string, x: number, y: number): void {
    if (this.active) return;
    this.active = true;
    this.path = path;
    const rx = round(x);
    const ry = round(y);
    this.lastX = rx;
    this.lastY = ry;
    this.velX = 0;
    this.velY = 0;
    this.append('mark_open', path, {});
    this.append('set', path, this.fieldsFor(rx, ry));
  }

  public move(x: number, y: number): void {
    if (!this.active || this.path === null) return;
    const rx = round(x);
    const ry = round(y);
    this.velX = rx - this.lastX;
    this.velY = ry - this.lastY;
    this.lastX = rx;
    this.lastY = ry;
    this.append('set', this.path, this.fieldsFor(rx, ry));
  }

  /** Pointer-up or pointer-cancel: with a `settle` hook, animate release-settle
   * first; otherwise close with marks and yield one op (the test contract). */
  public up(): void {
    if (!this.active || this.path === null) return;
    const path = this.path;
    if (this.settle !== null) {
      // Release-settle: hand off to the animator; it calls done() at rest, and
      // only then do we close the gesture with marks.
      this.active = false;
      this.path = null;
      const from = { x: this.lastX, y: this.lastY };
      const velocity = { x: this.velX, y: this.velY };
      this.settle(
        from,
        velocity,
        (x, y) => {
          this.append('set', path, this.fieldsFor(x, y));
          this.onFrame?.();
        },
        () => {
          this.append('mark_close', path, {});
          this.close(path);
        },
      );
      return;
    }
    this.append('mark_close', path, {});
    this.active = false;
    this.path = null;
    this.close(path);
  }
}
