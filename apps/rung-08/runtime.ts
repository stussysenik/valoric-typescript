//! apps/rung-08/runtime.ts — the rung-08 runtime (openspec/changes/rung-08,
//! specs/roundtrip/spec.md §2–3). One store, one log, one fold: boot loads
//! the stored log; a blank store runs the propose leg (frozen tape) and
//! accepts the whole-app proposal as ONE `w:"golem"` gesture before anything
//! renders. Reload replays the same canonical bytes and rebuilds the DAG —
//! a refused replay is named and the valid prefix still boots (T23). The
//! readback is fold(events), never a shadow document.

import {
  LogEngine,
  HistoryEngine,
  foldEvents,
  RefusalError,
  type Op,
  type Refusal,
  type State,
} from '../../ts/canvas/binding.ts';
import { loadDocument, saveDocument, replayLog, rebuildDag, type PersistIo } from '../../ts/persist.ts';
import { COUNTER, PROSE_ONLY, acceptProposal, proposeApp, type ProposalOutcome } from './document.ts';

export interface BootResult {
  readonly runtime: Rung08Runtime;
  /** The boot's own refusal: the store held a log that refuses to replay
   * (T23 — named, valid prefix boots). Not the loop's refusal. */
  readonly refusal: Refusal | null;
  /** The propose/accept outcome of the first (blank-store) run. */
  readonly outcome: ProposalOutcome | null;
}

/** The loop that builds the app from the prompt, once per blank store:
 * propose (tape) → validate → accept as one gesture → save. The demo and
 * the gate share this exact function — no second journey anywhere. */
export async function buildFromPrompt(io: PersistIo): Promise<ProposalOutcome> {
  const outcome = await proposeApp(COUNTER);
  if (outcome.accepted && outcome.op !== null) {
    const engine = new LogEngine();
    acceptProposal(engine, outcome.op, 1);
    await saveDocument(io, engine.events());
    engine.free();
  }
  return outcome;
}

export class Rung08Runtime {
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
   * builds the app from the corpus prompt first. A refused replay is named
   * and the valid prefix still boots (T23). A corrupt COMPLETE line refuses
   * by name at the load boundary (FORMAT §1) — the boot never throws, the
   * corrupt bytes are never touched, and the runtime boots on an empty log. */
  public static async boot(io: PersistIo, now: () => number = () => 1): Promise<BootResult> {
    let doc: string;
    try {
      doc = await loadDocument(io);
    } catch (err) {
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      const engine = new LogEngine();
      const hist = new HistoryEngine();
      return { runtime: new Rung08Runtime(engine, hist, io, now), refusal, outcome: null };
    }
    let outcome: ProposalOutcome | null = null;
    if (doc === '') {
      outcome = await buildFromPrompt(io);
      doc = await loadDocument(io);
    }
    const engine = new LogEngine();
    replayLog(doc, engine);
    const hist = new HistoryEngine();
    const refusal = rebuildDag(engine, hist);
    return { runtime: new Rung08Runtime(engine, hist, io, now), refusal, outcome };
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

  /** Persist the log through the io seam. Every awaited act — undo, redo —
   * awaits it, so a reload after any awaited act replays the same bytes.
   * A rejected write is named and the next persist retries. */
  private async persist(): Promise<void> {
    try {
      await saveDocument(this.io, this.engine.events());
      this.persistRefusalValue = null;
    } catch {
      this.persistRefusalValue = { rule: 'persist_failed', path: '' };
    }
  }

  /** One undo across the accepted gesture — the DAG, not a stack. The
   * inverse is journaled as a `w:"human"` write with the caller's clock
   * (never read, always supplied — surface.rs law), then persisted. */
  public async undo(): Promise<boolean> {
    const op = this.hist.undo();
    if (op === null) return false;
    journalGesture(this.engine, 'human', op, this.now());
    await this.persist();
    return true;
  }

  /** One redo across the accepted gesture. */
  public async redo(): Promise<boolean> {
    const op = this.hist.redo();
    if (op === null) return false;
    journalGesture(this.engine, 'human', op, this.now());
    await this.persist();
    return true;
  }

  /** The demo's refusal leg: propose a prose-only prompt, show the named
   * refusal, change zero bytes. The loop continues on the log as it stands. */
  public async refuseProse(): Promise<ProposalOutcome> {
    return proposeApp(PROSE_ONLY);
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}

/** Journals an op as one gesture with an explicit timestamp — the removal
 * law (journalOp) with a deterministic clock, so the gate never shares a
 * millisecond between two gestures. */
function journalGesture(log: LogEngine, writer: 'human' | 'golem', op: Op, t: number): void {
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

// -- The emitted app's binding: one mounted runtime, one folded snapshot. --

let mounted: Rung08Runtime | null = null;
let snapshot: State = {};
const listeners = new Set<() => void>();

/** Mount the booted runtime — the emitted app's first act. The folded
 * snapshot replaces the boot-time empty state and every listener re-reads. */
export function mount(runtime: Rung08Runtime): void {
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

/** The emitted app's undo: journal the inverse, then re-fold. */
export async function undo(): Promise<void> {
  if (mounted === null) return;
  await mounted.undo();
  snapshot = mounted.read();
  for (const listener of listeners) listener();
}

/** The emitted app's redo: journal the inverse, then re-fold. */
export async function redo(): Promise<void> {
  if (mounted === null) return;
  await mounted.redo();
  snapshot = mounted.read();
  for (const listener of listeners) listener();
}
