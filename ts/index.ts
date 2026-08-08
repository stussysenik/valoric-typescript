import * as wasm from '../core/pkg/valoric_core.js';

export type Writer = "human" | "golem" | "import";
export type Kind = "set" | "remove" | "mark_open" | "mark_close";

export interface Payload {
  readonly path: string;
  /** A value on a `set`, an absence (null) on a `remove`. */
  readonly fields: Readonly<Record<string, number | null>>;
}

export interface Event {
  readonly seq: number;
  readonly t: number;
  readonly w: Writer;
  readonly kind: Kind;
  readonly payload: Payload;
}

export interface Op {
  readonly id: string;
  readonly name: string;
  readonly fwd: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
  readonly inv: Readonly<Record<string, Readonly<Record<string, number | null>>>>;
  readonly from: number;
  readonly to: number;
}

export type State = Readonly<Record<string, Readonly<Record<string, number>>>>;

export interface OpStats {
  readonly id: string;
  readonly name: string;
  readonly duration: number;
  readonly event_count: number;
  readonly is_gesture: boolean;
}

export interface WriterStats {
  readonly ops_count: number;
  readonly event_count: number;
  readonly total_duration: number;
}

export interface AnalysisResult {
  readonly op_stats: readonly OpStats[];
  readonly inter_op_intervals: readonly number[];
  readonly per_writer_breakdown: Readonly<Record<Writer, WriterStats>>;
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

/**
 * Validates an operation against a state.
 * Returns null if valid, or a Refusal if invalid.
 */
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

/**
 * Validates a whole state against the grammar (path formats, wires, motions,
 * expressions, routers, clock). Returns null if valid, or a Refusal if invalid.
 */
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

/**
 * Folds a sequence of events (NDJSON log) into the current State.
 */
export function foldEvents(logStr: string): State {
  const res = wasm.fold_events(logStr);
  return JSON.parse(res) as State;
}

/**
 * Parses and re-serializes a log canonically — the store's I/O. A torn
 * trailing line is dropped per DOCS/FORMAT.md §1; the output is the bytes a
 * file or a relay would carry.
 */
export function canonicalizeLog(logStr: string): string {
  return wasm.canonicalize_log(logStr);
}

/**
 * Merges two logs (canonical NDJSON each) into one canonical NDJSON log.
 * Deterministic total order by `(t, w, kind, payload)`, dedupe by content,
 * dense `seq` renumber — two offline machines converge with no server.
 */
export function mergeEvents(aLog: string, bLog: string): string {
  return wasm.merge_events(aLog, bLog);
}

/**
 * relaySync (openspec/changes/relay): cache log and client log in, merged
 * canonical NDJSON out. The same merge law, on the wire — the relay
 * fabricates nothing and reads no wall clock.
 */
export function relaySync(cacheLog: string, clientLog: string): string {
  return wasm.relay_sync(cacheLog, clientLog);
}

/**
 * Coalesces a sequence of events (NDJSON log) into operations.
 */
export function coalesceEvents(logStr: string): readonly Op[] {
  const res = wasm.coalesce_events(logStr);
  return JSON.parse(res) as readonly Op[];
}

/**
 * Hashes an operation, populating its id.
 */
export function hashOp(op: Omit<Op, "id"> | Op): Op {
  const res = wasm.hash_op(JSON.stringify(op));
  return JSON.parse(res) as Op;
}

/**
 * Inverts an operation to compute its undo counterpart.
 */
export function invertOp(op: Op): Op {
  const res = wasm.invert_op(JSON.stringify(op));
  return JSON.parse(res) as Op;
}

/**
 * Applies an operation directly onto a State.
 */
export function applyOpToState(state: State, op: Op): State {
  const res = wasm.apply_op_to_state(JSON.stringify(state), JSON.stringify(op));
  return JSON.parse(res) as State;
}

/**
 * Evaluates the expression living at a document path — the typed timeline
 * read. Pure and deterministic: the same state, path, and clock produce the
 * same i64. The preview binds this to prove preview parity with the core.
 */
export function evalAt(state: State, path: string, clock: number): number {
  return Number(wasm.eval_at(JSON.stringify(state), path, BigInt(clock)));
}

/**
 * Calculates timing and log analysis metrics from an NDJSON event log.
 */
export function analyzeEvents(logStr: string): AnalysisResult {
  const res = wasm.analyze_events(logStr);
  return JSON.parse(res) as AnalysisResult;
}

/**
 * The session's event log, owned by the WASM core. The shell appends through this
 * handle and never holds an event itself — the binding owns all document state.
 */
export class LogEngine {
  private readonly inner: wasm.LogEngine;

  constructor() {
    this.inner = new wasm.LogEngine();
  }

  /**
   * Append one event. `fields` is a JSON object of integers (a `set`) or
   * nulls (a `remove`); a float, a malformed shape, or a kind-law violation
   * is rejected and nothing is written. Returns the assigned `seq`.
   */
  public append(
    t: number,
    w: Writer,
    kind: Kind,
    path: string,
    fields: Readonly<Record<string, number | null>>,
  ): number {
    return this.inner.append(BigInt(t), w, kind, path, JSON.stringify(fields));
  }

  /**
   * The whole log as canonical NDJSON — the same spelling `fold` and `coalesce` read.
   */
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

/**
 * Strongly-typed TypeScript wrapper around the WASM History engine.
 */
export class HistoryEngine {
  private readonly inner: wasm.HistoryEngine;

  constructor() {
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
      const res = this.inner.undo();
      return JSON.parse(res) as Op;
    } catch {
      return null;
    }
  }

  public redo(): Op | null {
    try {
      const res = this.inner.redo();
      return JSON.parse(res) as Op;
    } catch {
      return null;
    }
  }

  public state(): State {
    const res = this.inner.state();
    return JSON.parse(res) as State;
  }

  public canUndo(): boolean {
    return this.inner.can_undo();
  }

  public canRedo(): boolean {
    return this.inner.can_redo();
  }

  public branch(): readonly (readonly [string, string, string])[] {
    return JSON.parse(this.inner.branch()) as readonly (readonly [string, string, string])[];
  }

  public stateAt(head: string): State {
    return JSON.parse(this.inner.state_at(head)) as State;
  }

  public free(): void {
    this.inner.free();
  }
}
