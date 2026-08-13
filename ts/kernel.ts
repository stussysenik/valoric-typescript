//! The kernel seam — the only file that touches the WASM glue. Everything
//! downstream sees typed `Effect`s and `RefusalError`s, never a raw wasm call.
//! effect-ts carries the typed error channel; the kernel is a `Layer` the store
//! depends on. Robotics-grade contract: every fallible op is in the error
//! channel, never an uncaught throw.

import { Effect } from "effect";
import type { Op, State } from "./types.ts";

import { default as init, HistoryEngine, LogEngine } from "../public/wasm/valoric_core.js";

/** A kernel refusal surfaced through the typed channel — never a raw string. */
export class KernelRefusal extends Error {
  readonly refusal: { rule: string; path: string };
  constructor(refusal: { rule: string; path: string }) {
    super(`${refusal.path}: ${refusal.rule}`);
    this.refusal = refusal;
    this.name = "KernelRefusal";
  }
}

/** Failure to boot the wasm module itself (network, compile). */
export class KernelBootError extends Error {
  constructor(cause: unknown) {
    super(`kernel boot failed: ${cause}`);
    this.name = "KernelBootError";
  }
}

/** The live kernel: owns the wasm-backed engines. Construct via `KernelLive`. */
export class Kernel {
  readonly history: HistoryEngine;
  readonly log: LogEngine;
  private constructor(history: HistoryEngine, log: LogEngine) {
    this.history = history;
    this.log = log;
  }

  /** Boot the wasm module once, then construct engines. Idempotent. */
  static readonly boot: Effect.Effect<Kernel, KernelBootError> = Effect.gen(function* () {
    yield* Effect.tryPromise({
      try: () => init(),
      catch: (cause) => new KernelBootError(cause),
    });
    const history = new HistoryEngine();
    const log = new LogEngine();
    return new Kernel(history, log);
  });

  /** Parse a structured refusal thrown by the glue, or fall back to `unknown`. */
  private static refusalOrThrow(err: unknown): KernelRefusal | Error {
    const message = err instanceof Error ? err.message : typeof err === "string" ? err : null;
    if (message === null) return err instanceof Error ? err : new Error(String(err));
    try {
      const parsed = JSON.parse(message) as { rule?: unknown; path?: unknown };
      if (typeof parsed.rule === "string") {
        return new KernelRefusal({ rule: parsed.rule, path: typeof parsed.path === "string" ? parsed.path : "" });
      }
    } catch {
      // Not a structured refusal — surface as a plain error.
    }
    return err instanceof Error ? err : new Error(message);
  }

  /** Commit a named op. Refusals (grammar/validation) enter the error channel. */
  commit(name: string, op: Op): Effect.Effect<void, KernelRefusal> {
    return Effect.try({
      try: () => this.history.commit(name, JSON.stringify(op)),
      catch: (err) => {
        const refusal = Kernel.refusalOrThrow(err);
        return refusal instanceof KernelRefusal ? refusal : new KernelRefusal({ rule: "kernel_error", path: refusal.message });
      },
    });
  }

  undo(): Effect.Effect<Op | null, KernelRefusal> {
    return Effect.try({
      try: () => {
        const json = this.history.undo();
        return (json ? (JSON.parse(json) as Op) : null);
      },
      catch: (err) => new KernelRefusal({ rule: "kernel_error", path: String(err) }),
    });
  }

  redo(): Effect.Effect<Op | null, KernelRefusal> {
    return Effect.try({
      try: () => {
        const json = this.history.redo();
        return (json ? (JSON.parse(json) as Op) : null);
      },
      catch: (err) => new KernelRefusal({ rule: "kernel_error", path: String(err) }),
    });
  }

  /** The current folded state — pure read, never fails. */
  state(): State {
    return JSON.parse(this.history.state()) as State;
  }

  canUndo(): boolean {
    return this.history.can_undo();
  }

  canRedo(): boolean {
    return this.history.can_redo();
  }

  /** Active branch oldest-first: [version id, commit label, op name]. */
  branch(): ReadonlyArray<readonly [string, string, string]> {
    return JSON.parse(this.history.branch()) as ReadonlyArray<readonly [string, string, string]>;
  }

  /** Folded state at a prior version, without moving the head. */
  stateAt(head: string): State {
    return JSON.parse(this.history.state_at(head)) as State;
  }
}
