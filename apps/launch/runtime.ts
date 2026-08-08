//! apps/launch/runtime.ts — the launch demo's runtime (openspec/changes/
//! launch-loop, spec §4). One LogEngine per session, seeded from the store the
//! journey wrote: the preview reads the document by folding the same log, never
//! a shadow state. A click on a wired node journals ONE w:"human" gesture
//! through the same append path the journey used (wire-click, rung-02), gated
//! by validateOpAgainstState before any byte changes; the click's value comes
//! from the document's own click expression, evaluated by the core. A corrupt
//! store names its refusal and the valid prefix still boots (T23).

import {
  LogEngine,
  HistoryEngine,
  foldEvents,
  evalAt,
  hashOp,
  validateOpAgainstState,
  RefusalError,
  type Op,
  type Refusal,
  type State,
} from '../../ts/canvas/binding.ts';
import { renderWires } from '../../ts/wiring/index.ts';
import { loadDocument, saveDocument, replayLog, rebuildDag, type PersistIo } from '../../ts/persist.ts';

/** Journals any op as one gesture with an explicit timestamp — the removal
 * law (journalOp): mark_open/set.../mark_close, one writer, one clock. */
function journalGesture(engine: LogEngine, writer: 'human', op: Op, t: number): void {
  engine.append(t, writer, 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    const setKeys = Object.keys(sets);
    const removeKeys = Object.keys(removes);
    if (setKeys.length > 0) engine.append(t, writer, 'set', path, sets);
    if (removeKeys.length > 0) engine.append(t, writer, 'remove', path, removes);
  }
  engine.append(t, writer, 'mark_close', 'doc', {});
}

/** The node part of a dotted wire endpoint (`a.b.c.field` -> `a.b.c`). */
function nodeOf(endpoint: string): string | null {
  const dot = endpoint.lastIndexOf('.');
  if (dot <= 0) return null;
  return endpoint.slice(0, dot);
}

/** A root expression whose Ref slot targets the wire's from-endpoint — the
 * document's own click arithmetic (rung-02's expr/click, any spelling). */
function clickRefOf(state: State, endpoint: string): string | null {
  for (const [path, fields] of Object.entries(state)) {
    if (!path.startsWith('expr/') || fields['kind'] !== 1) continue;
    if (fields[`target:${endpoint}`] !== 1) continue;
    const parent = path.slice(0, path.lastIndexOf('/'));
    if (parent !== '' && state[parent]?.['kind'] === 2) return path;
  }
  return null;
}

/** The interactive runtime: the journey's document reader and writer. */
export class LaunchRuntime {
  private readonly engine: LogEngine;
  private readonly hist: HistoryEngine;
  private readonly io: PersistIo;
  private readonly now: () => number;

  private constructor(engine: LogEngine, hist: HistoryEngine, io: PersistIo, now: () => number) {
    this.engine = engine;
    this.hist = hist;
    this.io = io;
    this.now = now;
  }

  /** Boot from the store the journey wrote: load → replay → rebuild the DAG.
   * A refused replay is named and the valid prefix still boots (T23); a log
   * that does not parse at all is refused `corrupt_log_line` at the load
   * boundary — either way, zero bytes are written and the boot never throws. */
  public static async boot(io: PersistIo, now: () => number): Promise<{ readonly runtime: LaunchRuntime; readonly refusal: Refusal | null }> {
    let doc: string;
    try {
      doc = await loadDocument(io);
    } catch (err) {
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      const engine = new LogEngine();
      const hist = new HistoryEngine();
      return { runtime: new LaunchRuntime(engine, hist, io, now), refusal };
    }
    const engine = new LogEngine();
    const hist = new HistoryEngine();
    let refusal: Refusal | null = null;
    try {
      replayLog(doc, engine);
      refusal = rebuildDag(engine, hist);
    } catch {
      refusal = { rule: 'boot_corrupt_log', path: 'boot' };
    }
    return { runtime: new LaunchRuntime(engine, hist, io, now), refusal };
  }

  /** The document readback: fold of the very log this runtime appends to. */
  public read(): State {
    return foldEvents(this.engine.events());
  }

  /** One click on a node: the wire-verb gesture, journaled w:"human". A node
   * with no active wire from it, no click expression, or an unevaluable click
   * refuses by name — zero bytes in every case. */
  public async click(nodePath: string): Promise<Refusal | null> {
    const state = this.read();
    const wire = renderWires(state).find((w) => nodeOf(w.from) === nodePath);
    if (wire === undefined) {
      return { rule: 'rung02_unwired_click', path: nodePath };
    }
    const refPath = clickRefOf(state, wire.from);
    if (refPath === null) {
      return { rule: 'launch_no_click_expr', path: nodePath };
    }
    const node = nodeOf(wire.from);
    if (node === null) return { rule: 'launch_no_click_expr', path: nodePath };
    const field = wire.from.slice(wire.from.lastIndexOf('.') + 1);
    try {
      const current = evalAt(state, refPath, 0);
      const next = evalAt(state, refPath.slice(0, refPath.lastIndexOf('/')), 0);
      const op = hashOp({
        name: 'launch:click',
        fwd: { [node]: { [field]: next } },
        inv: { [node]: { [field]: current } },
        from: 0,
        to: 0,
      });
      const refusal = validateOpAgainstState(state, op);
      if (refusal !== null) return refusal;
      journalGesture(this.engine, 'human', op, this.now());
      this.hist.commit(op.name, op);
    } catch {
      return { rule: 'launch_click_eval', path: nodePath };
    }
    try {
      await saveDocument(this.io, this.engine.events());
    } catch {
      // A rejected store write is named persist_failed, never the eval name
      // (the sweep-7 io-failure law): the gesture IS journaled in the
      // in-memory log — it stays authoritative — and the store keeps its
      // last settled snapshot; the next settle point retries.
      return { rule: 'persist_failed', path: 'log' };
    }
    return null;
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}

// -- The preview's binding: one mounted runtime, one folded snapshot. --

let mounted: LaunchRuntime | null = null;
let snapshot: State = {};
const listeners = new Set<() => void>();
let clickRefusal: ((refusal: Refusal | null) => void) | null = null;

/** Mount the booted runtime — the preview's first act. The folded snapshot
 * replaces the boot-time empty state and every listener re-reads. */
export function mount(runtime: LaunchRuntime): void {
  mounted = runtime;
  snapshot = runtime.read();
  for (const listener of listeners) listener();
}

/** The store protocol the preview subscribes to (useSyncExternalStore). */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSnapshot(): State {
  return snapshot;
}

/** The preview's click binding: journal one w:"human" gesture on the document,
 * then re-fold. A refusal is surfaced to the page by name, zero bytes. */
export async function wireClick(nodePath: string): Promise<void> {
  if (mounted === null) return;
  const refusal = await mounted.click(nodePath);
  clickRefusal?.(refusal);
  if (refusal !== null) return;
  snapshot = mounted.read();
  for (const listener of listeners) listener();
}

/** The preview's display readback: the folded snapshot's value at the expr
 * path. Total — a refused evaluation renders nothing instead of throwing. */
export function readExpr(exprPath: string): number | null {
  try {
    return evalAt(snapshot, exprPath, 0);
  } catch {
    return null;
  }
}

/** Wire the page's latest-refusal line to click outcomes. */
export function setClickRefusal(listener: (refusal: Refusal | null) => void): void {
  clickRefusal = listener;
}
