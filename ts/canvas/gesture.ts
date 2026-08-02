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

const round = (n: number): number => Math.round(n);

export class Gesture {
  private active = false;
  private path: string | null = null;

  private readonly append: Append;
  private readonly fieldsFor: FieldsFor;
  private readonly close: Close;

  public constructor(
    append: Append,
    fieldsFor: FieldsFor,
    close: Close,
  ) {
    this.append = append;
    this.fieldsFor = fieldsFor;
    this.close = close;
  }

  public down(path: string, x: number, y: number): void {
    if (this.active) return;
    this.active = true;
    this.path = path;
    this.append('mark_open', path, {});
    this.append('set', path, this.fieldsFor(round(x), round(y)));
  }

  public move(x: number, y: number): void {
    if (!this.active || this.path === null) return;
    this.append('set', this.path, this.fieldsFor(round(x), round(y)));
  }

  /** Pointer-up or pointer-cancel: the gesture still closes with marks and yields one op. */
  public up(): void {
    if (!this.active || this.path === null) return;
    this.append('mark_close', this.path, {});
    this.active = false;
    const path = this.path;
    this.path = null;
    this.close(path);
  }
}
