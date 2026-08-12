//! The browser-leg binding. `ts/index.ts` binds the nodejs wasm build (tests);
//! this module binds the web build (the served surface). Same types, same JSON
//! string boundary, same wrapper shapes — two runtimes, one vocabulary.

import init, * as wasm from '../../core/pkg-web/valoric_core.js';
import type {
  AnalysisResult,
  Event,
  Kind,
  Op,
  OpStats,
  Payload,
  State,
  Writer,
  WriterStats,
} from '../index.ts';

export type { AnalysisResult, Event, Kind, Op, OpStats, Payload, State, Writer, WriterStats };

let ready: Promise<void> | null = null;

/** Load the wasm module. Idempotent; must be awaited before the first call. */
export function initWasm(): Promise<void> {
  if (ready === null) {
    ready = (async () => {
      // The web build's default init() fetches the .wasm over HTTP; under node
      // (tests) there is no server, so load the same binary synchronously.
      // The node:fs builtin is reached only through process.getBuiltinModule,
      // keeping this file importable in the browser bundle.
      if (typeof process !== 'undefined' && typeof process.getBuiltinModule === 'function') {
        const fs = process.getBuiltinModule('node:fs') as typeof import('node:fs');
        const url = new URL('../../core/pkg-web/valoric_core_bg.wasm', import.meta.url);
        const module = new WebAssembly.Module(fs.readFileSync(url));
        wasm.initSync(module);
      } else {
        await init();
      }
    })();
  }
  return ready;
}

/** Folds a sequence of events (NDJSON log) into the current State. */
export function foldEvents(logStr: string): State {
  return JSON.parse(wasm.fold_events(logStr)) as State;
}

/** Coalesces a sequence of events (NDJSON log) into operations. */
export function coalesceEvents(logStr: string): readonly Op[] {
  return JSON.parse(wasm.coalesce_events(logStr)) as readonly Op[];
}

/** Parses and re-serializes a log canonically — the store's I/O (merge spec).
 * A torn trailing line is dropped per DOCS/FORMAT.md §1; the output is the
 * bytes a file or a relay would carry. Same spelling as ts/index.ts's
 * canonicalizeLog, bound to the web wasm leg. */
export function canonicalizeLog(logStr: string): string {
  return wasm.canonicalize_log(logStr);
}

/** Calculates timing and log analysis metrics from an NDJSON event log. */
export function analyzeEvents(logStr: string): AnalysisResult {
  return JSON.parse(wasm.analyze_events(logStr)) as AnalysisResult;
}

/** The typed timeline read — same state, path, and clock produce the same i64
 * on every leg. The canvas preview proves parity against this (product-horizon
 * motion timeline editing); the node leg binds the same name in ts/index.ts. */
export function evalAt(state: State, path: string, clock: number): number {
  return Number(wasm.eval_at(JSON.stringify(state), path, BigInt(clock)));
}

/** Hashes an operation, populating its id. The browser leg of ts/index.ts's
 * hashOp — the golem seam must not pull the node binding into the bundle. */
export function hashOp(op: Omit<Op, 'id'> | Op): Op {
  return JSON.parse(wasm.hash_op(JSON.stringify(op))) as Op;
}

/** Validates an operation against a state. Returns null if valid, or a
 * Refusal if invalid — the grammar gate, browser leg. */
export function validateOpAgainstState(state: State, op: Op): Refusal | null {
  try {
    wasm.validate_op_against_state(JSON.stringify(state), JSON.stringify(op));
    return null;
  } catch (err: unknown) {
    // The core throws a string (a JSON refusal) or a real error; anything
    // else is rethrown — the rule is never parsed from an untyped shape.
    const message = err instanceof Error ? err.message : typeof err === 'string' ? err : null;
    if (message === null) throw err;
    try {
      return JSON.parse(message) as Refusal;
    } catch {
      throw err;
    }
  }
}

/** Validates a whole state against the grammar (path formats, wires, motions,
 * expressions, routers, clock). Returns null if valid, or a Refusal if
 * invalid — the grammar gate, browser leg of ts/index.ts's validateState. */
export function validateState(state: State): Refusal | null {
  try {
    wasm.validate_state(JSON.stringify(state));
    return null;
  } catch (err: unknown) {
    // The core throws a string (a JSON refusal) or a real error; anything
    // else is rethrown — the rule is never parsed from an untyped shape.
    const message = err instanceof Error ? err.message : typeof err === 'string' ? err : null;
    if (message === null) throw err;
    try {
      return JSON.parse(message) as Refusal;
    } catch {
      throw err;
    }
  }
}

/** Merges two logs (canonical NDJSON each) into one canonical NDJSON log.
 * Deterministic total order by `(t, w, kind, payload)`, dedupe by content,
 * dense `seq` renumber — two offline machines converge with no server. The
 * browser leg of ts/index.ts's mergeEvents; the golem seam must not pull the
 * node binding into the bundle. */
export function mergeEvents(aLog: string, bLog: string): string {
  return wasm.merge_events(aLog, bLog);
}

/** The session's event log, owned by the WASM core. */
export class LogEngine {
  private readonly inner: wasm.LogEngine;

  public constructor() {
    this.inner = new wasm.LogEngine();
  }

  public append(
    t: number,
    w: Writer,
    kind: Kind,
    path: string,
    fields: Readonly<Record<string, number | null>>,
  ): number {
    return this.inner.append(BigInt(t), w, kind, path, JSON.stringify(fields));
  }

  public events(): string {
    return this.inner.events();
  }

  public len(): number {
    return this.inner.len();
  }

  public free(): void {
    this.inner.free();
  }
}

export interface Refusal {
  readonly rule: string;
  readonly path: string;
}

export class RefusalError extends Error {
  readonly refusal: Refusal;
  constructor(refusal: Refusal) {
    super(`${refusal.path}: ${refusal.rule}`);
    this.refusal = refusal;
    this.name = "RefusalError";
  }
}

/** The load seam's refusal law (DOCS/FORMAT.md §1): the core throws a
 * structured refusal (rule + byte detail) for a corrupt COMPLETE line; a
 * RefusalError carries its own named refusal; any other thrown value — a
 * raw string, a drifting Error message — falls back to the caller's stable
 * name. A raw throw is never promoted to the rule. */
export function refusalFromThrown(err: unknown, fallback: Refusal): Refusal {
  if (err instanceof RefusalError) return err.refusal;
  if (typeof err === 'string') {
    try {
      const parsed = JSON.parse(err) as { rule?: unknown; path?: unknown };
      if (typeof parsed.rule === 'string') {
        return { rule: parsed.rule, path: typeof parsed.path === 'string' ? parsed.path : '' };
      }
    } catch {
      // Not a structured refusal — the stable fallback holds.
    }
  }
  return fallback;
}

/** The commit view: undo/redo over the version DAG, owned by the WASM core. */
export class HistoryEngine {
  private readonly inner: wasm.HistoryEngine;

  public constructor() {
    this.inner = new wasm.HistoryEngine();
  }

  public commit(name: string, op: Op): void {
    let refusal: Refusal | null = null;
    try {
      this.inner.commit(name, JSON.stringify(op));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : typeof err === 'string' ? err : null;
      if (message === null) throw err;
      try {
        refusal = JSON.parse(message) as Refusal;
      } catch {
        throw err;
      }
    }
    if (refusal) {
      throw new RefusalError(refusal);
    }
  }

  public undo(): Op | null {
    try {
      return JSON.parse(this.inner.undo()) as Op;
    } catch {
      return null;
    }
  }

  public redo(): Op | null {
    try {
      return JSON.parse(this.inner.redo()) as Op;
    } catch {
      return null;
    }
  }

  public state(): State {
    return JSON.parse(this.inner.state()) as State;
  }

  public canUndo(): boolean {
    return this.inner.can_undo();
  }

  public canRedo(): boolean {
    return this.inner.can_redo();
  }

  /** The active branch, oldest first: [version id, commit label, op name]. */
  public branch(): readonly (readonly [string, string, string])[] {
    return JSON.parse(this.inner.branch()) as readonly (readonly [string, string, string])[];
  }

  /** The folded state at a prior version, without moving the head. */
  public stateAt(head: string): State {
    return JSON.parse(this.inner.state_at(head)) as State;
  }

  public free(): void {
    this.inner.free();
  }
}
