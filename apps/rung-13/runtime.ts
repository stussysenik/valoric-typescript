//! apps/rung-13/runtime.ts — the venue-13 runtime (openspec/changes/venues,
//! specs/apple/spec.md §2/§3). One runtime per venue surface. The document
//! lives on the caller's disk; boot is a load -> replay -> gate, never a
//! sync. An agent act through an intent journals the intent's DECLARED edits
//! as ordinary events — mark_open..mark_close, ONE gesture, through the
//! standard writer (`w:"golem"`, the agent writer the launch loop uses),
//! validated against the folded state by the same grammar gate a human drag
//! faces, then committed to the version DAG — so the act is undoable like
//! anything else and undo restores the pre-act state. Undo/redo journal the
//! op the DAG returns (undo() returns the inverted op, redo() the original —
//! the removal law), so an undone act is replayed by a reload as undone.
//! The runtime holds no second model of the document: reads go through the
//! engine's own fold (venue13_second_model refused by construction).

import {
  LogEngine,
  HistoryEngine,
  foldEvents,
  hashOp,
  validateOpAgainstState,
  RefusalError,
  type Op,
  type Refusal,
  type State,
} from '../../ts/canvas/binding.ts';
import { loadDocument, saveDocument, replayLog, rebuildDag, type PersistIo } from '../../ts/persist.ts';
import { ROOT, INTENT_NS, EDIT_NS, REFUSAL_NAMES, buildIntentDocument } from './document.ts';
import { gateIntentDocument, emitIntentSurface, type IntentSurface } from './surface.ts';

/** The surface evaluation result: the emitted metadata, or a named refusal
 * with zero bytes. */
export type SurfaceResult =
  | { readonly ok: true; readonly surface: IntentSurface }
  | { readonly ok: false; readonly refusal: Refusal };

/** Journal one op as ONE gesture (the one journaling law, removal §4.2): the
 * fwd values become set events, the nulls become remove events. */
function journalGesture(engine: LogEngine, writer: 'human' | 'golem', op: Op, t: number): void {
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

/** The venue runtime: one intent surface's reader and writer. */
export class Rung13Runtime {
  private engine: LogEngine;
  private hist: HistoryEngine;
  private readonly io: PersistIo;
  private readonly now: () => number;

  private constructor(engine: LogEngine, hist: HistoryEngine, io: PersistIo, now: () => number) {
    this.engine = engine;
    this.hist = hist;
    this.io = io;
    this.now = now;
  }

  /** Boot from the store: load -> replay -> rebuild the DAG. A blank store is
   * seeded with the venue fixture first. A corrupt complete line refuses by
   * name at the load boundary and the valid prefix still boots (T23). */
  public static async boot(
    io: PersistIo,
    now: () => number,
  ): Promise<{ readonly runtime: Rung13Runtime; readonly refusal: Refusal | null }> {
    let doc: string;
    let seeded = false;
    try {
      doc = await loadDocument(io);
    } catch (err) {
      const engine = new LogEngine();
      const hist = new HistoryEngine();
      const runtime = new Rung13Runtime(engine, hist, io, now);
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      return { runtime, refusal };
    }
    if (doc === '') {
      const engine = new LogEngine();
      buildIntentDocument(engine, now());
      doc = engine.events();
      engine.free();
      seeded = true;
    }
    const engine = new LogEngine();
    replayLog(doc, engine);
    const hist = new HistoryEngine();
    const runtime = new Rung13Runtime(engine, hist, io, now);
    // The boot seed is a write like any other (sweep-13 FINDING 1): it goes
    // through the persist seam, so a rejecting store is named persist_failed
    // (readable via persistRefusal()) — the in-memory seeded log stays
    // authoritative, the store keeps its blank snapshot, and the next act
    // retries. Bytes and timing are unchanged for a healthy store: the seed
    // still writes exactly once during boot.
    if (seeded) {
      await runtime.persist();
    }
    const refusal = rebuildDag(engine, hist);
    return { runtime, refusal };
  }

  /** The whole log as canonical NDJSON — the bytes a reload replays. */
  public events(): string {
    return this.engine.events();
  }

  /** The folded state the surface projects — the fold of the very log this
   * runtime journals to. No second model: reads go through the engine's
   * fold (venue13_second_model refused by construction). */
  public read(): State {
    return foldEvents(this.engine.events());
  }

  /** One agent act through a declared intent: journals the intent's declared
   * edits as ONE gesture through the standard writer, validated by the same
   * grammar gate a human drag faces, then committed to the DAG. Refusals:
   * an intent that is not a document node (`venue13_intent_not_document_data`),
   * an action outside the declared set (`venue13_unknown_action`), an
   * argument that is not a document path (`venue13_intent_arg_not_path`),
   * an unregistered target (`unregistered_source`), and an act that would
   * journal outside the declared edits (`venue13_act_out_of_scope`) — zero
   * bytes in every case. */
  public async act(slug: string, t: number): Promise<Refusal | null> {
    const state = this.read();
    const gate = gateIntentDocument(state);
    if (gate !== null) return gate;
    const prefix = `${INTENT_NS}/${slug}`;
    if (state[prefix] === undefined) {
      return { rule: 'venue13_intent_not_document_data', path: prefix };
    }
    const fwd: Record<string, Record<string, number>> = {};
    const inv: Record<string, Record<string, number | null>> = {};
    let declared = 0;
    for (const path of Object.keys(state).toSorted()) {
      if (!path.startsWith(`${prefix}/${EDIT_NS}/`)) continue;
      const idx = path.indexOf(`/${EDIT_NS}/`);
      const target = path.slice(idx + EDIT_NS.length + 2);
      if (!target.startsWith(`${ROOT}/`)) {
        return { rule: 'venue13_act_out_of_scope', path };
      }
      declared += 1;
      const fields = state[path] ?? {};
      const prior = state[target] ?? {};
      fwd[target] = { ...fields };
      const invFields: Record<string, number | null> = {};
      for (const field of Object.keys(fields)) {
        invFields[field] = prior[field] !== undefined ? prior[field] : null;
      }
      inv[target] = invFields;
    }
    if (declared === 0) {
      return { rule: 'venue13_act_out_of_scope', path: prefix };
    }
    const op = hashOp({ name: `venue13:act:${slug}`, fwd, inv, from: 0, to: 0 });
    const refusal = validateOpAgainstState(state, op);
    if (refusal !== null) return refusal;
    journalGesture(this.engine, 'golem', op, t);
    this.hist.commit(op.name, op);
    await this.persist();
    return this.persistRefusalValue;
  }

  /** Undo through the DAG, journaling the effect the DAG just applied (the
   * removal law: undo() returns the inverted op, redo() the original) — an
   * undone act is replayed by a reload as undone. */
  public async undo(t: number): Promise<Refusal | null> {
    const op = this.hist.undo();
    if (op === null) return null;
    journalGesture(this.engine, 'human', op, t);
    await this.persist();
    return this.persistRefusalValue;
  }

  /** Redo through the DAG, journaling the re-applied op as a human write. */
  public async redo(t: number): Promise<Refusal | null> {
    const op = this.hist.redo();
    if (op === null) return null;
    journalGesture(this.engine, 'human', op, t);
    await this.persist();
    return this.persistRefusalValue;
  }

  /** The surface gate over the current fold: every declaration is document
   * data, its action declared, its arguments document paths, its target
   * registered. Named, zero bytes. */
  public gate(): Refusal | null {
    return gateIntentDocument(this.read());
  }

  /** The emitted intent surface over the current fold — a deterministic
   * projection, or a named refusal. The surface itself never journals. */
  public surface(): SurfaceResult {
    const gate = gateIntentDocument(this.read());
    if (gate !== null) return { ok: false, refusal: gate };
    return { ok: true, surface: emitIntentSurface(this.read()) };
  }

  /** The last persist outcome. Cleared on a successful save; named
   * `persist_failed` when the store rejected (the sweep-7 io-failure law,
   * rung-07): a failed save never throws, never loses the in-memory log,
   * and the next persist retries. */
  private persistRefusalValue: Refusal | null = null;

  /** The last persist outcome, readable by the host (rung-15 spelling). */
  public persistRefusal(): Refusal | null {
    return this.persistRefusalValue;
  }

  /** Persist the canonical log through the io seam. Every awaited act —
   * act, undo, redo — awaits it, so a reload after any awaited act replays
   * the same bytes. */
  private async persist(): Promise<void> {
    try {
      await saveDocument(this.io, this.engine.events());
      this.persistRefusalValue = null;
    } catch {
      this.persistRefusalValue = { rule: 'persist_failed', path: ROOT };
    }
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}

export { REFUSAL_NAMES };
