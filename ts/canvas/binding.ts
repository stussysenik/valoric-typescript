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

/** Calculates timing and log analysis metrics from an NDJSON event log. */
export function analyzeEvents(logStr: string): AnalysisResult {
  return JSON.parse(wasm.analyze_events(logStr)) as AnalysisResult;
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
    fields: Readonly<Record<string, number>>,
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
    } catch (err: any) {
      try {
        refusal = JSON.parse(err.message || err) as Refusal;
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

  public free(): void {
    this.inner.free();
  }
}
