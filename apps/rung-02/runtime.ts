//! apps/rung-02/runtime.ts — the interactive runtime (openspec/changes/rung-02,
//! spec §2). One store, one fold, one readback: the runtime reads the document
//! by folding the same log it appends to — no shadow document, no `useState`
//! counter. A click on a wired node journals ONE typed event through the same
//! append path a point-verb edit uses, gated before append; the click's value
//! is `count + 1` evaluated by the core from the document's pinned expression
//! (`expr/click`), not by TS arithmetic. Undo is a journaled `w: "human"`
//! write; a refused replay never kills the boot (T23).
//!
//! The same module is the emitted app's runtime import: `wireClick` and
//! `readExpr` are the bindings the emitted components call, reading the
//! mounted runtime's folded snapshot — the browser store is `useSyncExternalStore`
//! on that snapshot, never a second model.

import { LogEngine, HistoryEngine, foldEvents, evalAt, hashOp, validateOpAgainstState, RefusalError, type Op, type Refusal, type State } from '../../ts/canvas/binding.ts';
import { renderWires } from '../../ts/wiring/index.ts';
import { loadDocument, saveDocument, replayLog, rebuildDag, type PersistIo } from '../../ts/persist.ts';
import { DOC, buildCounterLog } from './document.ts';

/** Journals any op as one gesture with an explicit timestamp — the removal
 * law (journalOp) with a deterministic clock, so the gate never shares a
 * millisecond between two gestures. */
function journalGesture(log: LogEngine, writer: 'human', op: Op, t: number): void {
  log.append(t, writer, 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    const setKeys = Object.keys(sets);
    const removeKeys = Object.keys(removes);
    if (setKeys.length > 0) log.append(t, writer, 'set', path, sets);
    if (removeKeys.length > 0) log.append(t, writer, 'remove', path, removes);
  }
  log.append(t, writer, 'mark_close', 'doc', {});
}

/** The interactive runtime: the document's reader and writer, one per app. */
export class Rung02Runtime {
  private readonly engine: LogEngine;
  private readonly hist: HistoryEngine;
  private readonly io: PersistIo;
  private readonly now: () => number;
  private persistRefusalValue: Refusal | null = null;

  private constructor(engine: LogEngine, hist: HistoryEngine, io: PersistIo, now: () => number) {
    this.engine = engine;
    this.hist = hist;
    this.io = io;
    this.now = now;
  }

  /** Boot from the store: load → replay → rebuild the DAG. A blank store
   * builds the counter-card document first. A refused replay is named and the
   * valid prefix still boots (T23 — the boot is never killed). A corrupt
   * COMPLETE line refuses by name at the load boundary (FORMAT §1) — the
   * boot never throws, the corrupt bytes are never touched, and the runtime
   * boots on an empty log. */
  public static async boot(io: PersistIo, now: () => number): Promise<{ readonly runtime: Rung02Runtime; readonly refusal: Refusal | null }> {
    let doc: string;
    try {
      doc = await loadDocument(io);
    } catch (err) {
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      const engine = new LogEngine();
      const hist = new HistoryEngine();
      return { runtime: new Rung02Runtime(engine, hist, io, now), refusal };
    }
    if (doc === '') {
      doc = buildCounterLog();
      await saveDocument(io, doc);
    }
    const engine = new LogEngine();
    replayLog(doc, engine);
    const hist = new HistoryEngine();
    const refusal = rebuildDag(engine, hist);
    return { runtime: new Rung02Runtime(engine, hist, io, now), refusal };
  }

  /** The whole log as canonical NDJSON — the bytes a reload replays. */
  public events(): string {
    return this.engine.events();
  }

  /** The document readback: fold of the very log this runtime appends to. */
  public read(): State {
    return foldEvents(this.engine.events());
  }

  /** The named persist refusal — null when the store holds the log.
   * A rejected write is named `persist_failed` (sweep-7 FINDING 1 class):
   * the in-memory log stays authoritative, the store keeps its last settled
   * snapshot, and the next act retries. Never an unhandled throw — the host
   * calls `void undo()`, so a rejection would otherwise vanish as an
   * unhandled promise rejection. */
  public persistRefusal(): Refusal | null {
    return this.persistRefusalValue;
  }

  /** Persist the log through the io seam. Every awaited act — click, undo —
   * awaits it, so a reload after any awaited act replays the same bytes.
   * A rejected write is named and the next persist retries. */
  private async persist(): Promise<void> {
    try {
      await saveDocument(this.io, this.engine.events());
      this.persistRefusalValue = null;
    } catch {
      this.persistRefusalValue = { rule: 'persist_failed', path: DOC.button };
    }
  }

  /** The display's value — the expression ref over `count`, evaluated by the
   * core. Total: a refused evaluation (a corrupt doc's wire cycle, a missing
   * node) returns null, never a throw — the readback refuses by the core's
   * named error instead of killing the surface. */
  public display(): number | null {
    try {
      return evalAt(this.read(), DOC.display, 0);
    } catch {
      return null;
    }
  }

  /** One click on a node: journals one typed event, gated before append.
   * A node with no active wire from it refuses by name, zero bytes. */
  public async click(nodePath: string): Promise<Refusal | null> {
    const state = this.read();
    const wire = renderWires(state).find((w) => nodeOf(w.from) === nodePath);
    if (wire === undefined) {
      return { rule: 'rung02_unwired_click', path: nodePath };
    }
    const node = wire.from.slice(0, wire.from.lastIndexOf('.'));
    const field = wire.from.slice(wire.from.lastIndexOf('.') + 1);
    const current = evalAt(state, DOC.display, 0);
    const next = evalAt(state, DOC.click, 0);
    const op = hashOp({
      name: 'rung02:click',
      fwd: { [node]: { [field]: next } },
      inv: { [node]: { [field]: current } },
      from: 0,
      to: 0,
    });
    const refusal = validateOpAgainstState(state, op);
    if (refusal !== null) return refusal;
    journalGesture(this.engine, 'human', op, this.now());
    this.hist.commit(op.name, op);
    await this.persist();
    return null;
  }

  /** One undo: the DAG's inverse, journaled as a `w: "human"` write. */
  public async undo(): Promise<boolean> {
    const op = this.hist.undo();
    if (op === null) return false;
    journalGesture(this.engine, 'human', op, this.now());
    await this.persist();
    return true;
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}

// -- The emitted app's binding: one mounted runtime, one folded snapshot. --

let mounted: Rung02Runtime | null = null;
let snapshot: State = {};
const listeners = new Set<() => void>();

/** Mount the booted runtime — the emitted app's first act. The folded
 * snapshot replaces the boot-time empty state and every listener re-reads. */
export function mount(runtime: Rung02Runtime): void {
  mounted = runtime;
  snapshot = runtime.read();
  for (const listener of listeners) listener();
}

/** The store protocol the root component subscribes to (useSyncExternalStore). */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): State {
  return snapshot;
}

/** The node part of a dotted wire endpoint (`a.b.c.field` -> `a.b.c`), or
 * null when the endpoint is not dotted — such a wire is not clickable. */
function nodeOf(endpoint: string): string | null {
  const dot = endpoint.lastIndexOf('.');
  if (dot <= 0) return null;
  return endpoint.slice(0, dot);
}

/** The emitted display read: the folded snapshot's value at the expr path.
 * Total — a refused evaluation renders nothing instead of throwing. */
export function readExpr(exprPath: string): number | null {
  try {
    return evalAt(snapshot, exprPath, 0);
  } catch {
    return null;
  }
}

/** The emitted click binding: journal one event on the document, then re-fold. */
export async function wireClick(nodePath: string): Promise<void> {
  if (mounted === null) return;
  const refusal = await mounted.click(nodePath);
  if (refusal !== null) return;
  snapshot = mounted.read();
  for (const listener of listeners) listener();
}

/** The emitted app's undo: journal the inverse, then re-fold. */
export async function undo(): Promise<void> {
  if (mounted === null) return;
  await mounted.undo();
  snapshot = mounted.read();
  for (const listener of listeners) listener();
}
