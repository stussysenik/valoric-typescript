//! apps/convergence-demo/surface-doc.ts — one document, many surfaces. The
//! Valoric thesis (CLAUDE.md §1: "an edit in any verb is the same event on the
//! same document, and the other two see it immediately") made mechanical: one
//! LogEngine + HistoryEngine are the source of truth, a ConvergenceBus fans
//! every commit out to every subscribed pane, and a fork/merge cycle proves two
//! offline surfaces converge to byte-identical state through the core merge
//! law. Three panes read one doc; a forked second device edits offline and
//! merges back — all three panes then show the same converged document.

import {
  initWasm,
  foldEvents,
  coalesceEvents,
  hashOp,
  validateOpAgainstState,
  validateState,
  mergeEvents,
  LogEngine,
  HistoryEngine,
  RefusalError,
} from '../../ts/canvas/binding.ts';
import type { Op, Refusal, State } from '../../ts/canvas/binding.ts';
import { ConvergenceBus } from '../../ts/convergence-bus.ts';
import { replayLog, rebuildDag } from '../../ts/persist.ts';

/** A deterministic monotonic clock — conflict winners are decided by `t`, so a
 * demo controls it: a later `t` always wins, never by chance. */
export function ticker(start: number): () => number {
  let t = start;
  return () => (t += 10);
}

/** Journal one op as the canonical mark_open / set|remove / mark_close triple —
 * the closed seam every verb's edit passes through, so an edit is replayable,
 * coalesce-able, and merge-able. */
function journalGesture(engine: LogEngine, op: Op, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    if (Object.keys(sets).length > 0) engine.append(t, 'human', 'set', path, sets);
    if (Object.keys(removes).length > 0) engine.append(t, 'human', 'remove', path, removes);
  }
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/**
 * One document, many surfaces. Boot from a seed log (a fork point); commit an
 * op to fan it out to every pane; `mergeBytes` to fold another surface's
 * offline edits back in through the core merge law. Every mutating method
 * notifies the bus, so subscribed panes repaint from `read()` in the same
 * tick — simultaneity is a local broadcast, never a round-trip.
 */
export class SurfaceDoc {
  private engine: LogEngine;
  private hist: HistoryEngine;
  private readonly bus: ConvergenceBus;
  private readonly now: () => number;

  private constructor(engine: LogEngine, hist: HistoryEngine, bus: ConvergenceBus, now: () => number) {
    this.engine = engine;
    this.hist = hist;
    this.bus = bus;
    this.now = now;
  }

  /** Boot from a seed log (the fork point). */
  public static async boot(seedLog: string, bus: ConvergenceBus, now: () => number): Promise<SurfaceDoc> {
    await initWasm();
    const engine = new LogEngine();
    if (seedLog.trim() !== '') replayLog(seedLog, engine);
    const hist = new HistoryEngine();
    rebuildDag(engine, hist);
    return new SurfaceDoc(engine, hist, bus, now);
  }

  /** Subscribe a pane to repaints. Returns its unsubscribe handle. */
  public onRepaint(fn: () => void): () => void {
    return this.bus.subscribe(fn);
  }

  /** The whole log as canonical NDJSON — the bytes a fork carries. */
  public events(): string {
    return this.engine.events();
  }

  /** The document readback: fold of the very log this surface appends to. */
  public read(): State {
    return foldEvents(this.engine.events());
  }

  /** Commit one op through the closed seam, validating first, then fan out. A
   * refused op appends zero bytes, names the rule, and does NOT notify. */
  public commit(name: string, op: Op): Refusal | null {
    const stamped = hashOp({ ...op, name });
    const refusal = validateOpAgainstState(this.read(), stamped);
    if (refusal !== null) return refusal;
    journalGesture(this.engine, stamped, this.now());
    this.hist.commit(name, stamped);
    this.bus.notify();
    return null;
  }

  /** Fold another surface's offline edits into this one through the core merge
   * law and fan out. The merged bytes are adopted through the reopen path
   * (replay into a fresh engine, rebuild the DAG) — the grammar gate runs
   * before any local byte changes. Returns the refusal if the merged log is
   * grammar-invalid, else null. */
  public mergeBytes(otherLog: string): Refusal | null {
    let merged: string;
    try {
      merged = mergeEvents(this.events(), otherLog);
    } catch (err) {
      // The core refuses a grammar-invalid merge by throwing. The raw wasm
      // binding throws the JSON refusal as a STRING; the TS RefusalError
      // path carries it structured. Normalize both to a Refusal, name the
      // rule, and change no local byte — the merge law's refusal path
      // (rung-07's poisoned relay, mirrored here).
      if (err instanceof RefusalError) return err.refusal;
      if (typeof err === 'string') {
        try {
          const parsed = JSON.parse(err) as { rule?: unknown; path?: unknown };
          if (typeof parsed.rule === 'string') {
            return { rule: parsed.rule, path: typeof parsed.path === 'string' ? parsed.path : '' };
          }
        } catch {
          // Not a structured refusal — fall through to rethrow.
        }
      }
      throw err;
    }
    const engine = new LogEngine();
    replayLog(merged, engine);
    const hist = new HistoryEngine();
    const refusal = rebuildDag(engine, hist);
    if (refusal !== null) {
      engine.free();
      hist.free();
      return refusal;
    }
    this.engine.free();
    this.hist.free();
    this.engine = engine;
    this.hist = hist;
    this.bus.notify();
    return null;
  }

  /** Grammar-validity gate over the current fold — the refusal, or null. */
  public validate(): Refusal | null {
    return validateState(this.read());
  }

  /** Coalesced ops over the log — the gesture-level view. */
  public ops(): readonly Op[] {
    return coalesceEvents(this.events());
  }

  public undo(): boolean {
    const op = this.hist.undo();
    if (op === null) return false;
    journalGesture(this.engine, op, this.now());
    this.bus.notify();
    return true;
  }

  public canUndo(): boolean {
    return this.hist.canUndo();
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}

export type { Refusal };
