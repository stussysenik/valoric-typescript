//! The canonical document types — the same vocabulary the Rust kernel speaks.
//! One spelling, every projection. `ts/wasm.d.ts` declares the glue; this file
//! declares the domain. Never `as` here: the kernel's wire contract is the spec.

export type Writer = "human" | "golem" | "import";

export type Kind = "set" | "remove" | "mark_open" | "mark_close";

export interface Payload {
  readonly path: string;
  /** A value on a `set`, an absence (null) on a `remove`. */
  readonly fields: Readonly<Record<string, number | null>>;
}

export interface Event {
  readonly seq: number;
  readonly t: /** bigint on the wire, folded to number in the browser */ number;
  readonly w: Writer;
  readonly kind: Kind;
  readonly payload: Payload;
}

export interface Op {
  id: string;
  name: string;
  fwd: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
  inv: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
  from: number;
  to: number;
}

/** The folded document: path -> field -> integer. Floats unrepresentable. */
export type State = Readonly<Record<string, Readonly<Record<string, number>>>>;

export interface Refusal {
  readonly rule: string;
  readonly path: string;
}

/** A named, typed kernel refusal — never a raw string. Carries its rule + path. */
export class RefusalError extends Error {
  readonly refusal: Refusal;
  constructor(refusal: Refusal) {
    super(`${refusal.path}: ${refusal.rule}`);
    this.refusal = refusal;
    this.name = "RefusalError";
  }
}
