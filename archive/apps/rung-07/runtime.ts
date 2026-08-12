//! apps/rung-07/runtime.ts — the convergence runtime (openspec/changes/rung-07,
//! spec §2). One runtime per device page. Offline by default: boot is not a
//! sync — the document folds from the rolled state, and a sync is a manual
//! act (T20). A sync pushes the local canonical log through the relay seam
//! (`syncProject` via a `Call`, the closed seam) and adopts the merged bytes
//! ONLY through the reopen path: the merged log is replayed into a fresh
//! engine and DAG-rebuilt; bytes the grammar refuses are refused by name with
//! zero local bytes changed (`replay refused <rule>: <path>`, T23). The relay
//! never wins a conflict — it orders events already recorded (LWW on
//! `(t, w, kind, payload)`, T12); the demo never prompts, it reports
//! (`describeMerge` counts and writer classes, never device names, T20).

import { LogEngine, HistoryEngine, foldEvents, hashOp, validateOpAgainstState, RefusalError, type Op, type Refusal, type State } from '../../ts/canvas/binding.ts';
import { loadDocument, saveDocument, replayLog, rebuildDag, type PersistIo } from '../../ts/persist.ts';
import { syncProject, RelayError, type Call } from '../../ts/relay.ts';
import { ROOT, VALUE_PATH, POINT_PATH, buildDeviceLog } from './document.ts';

/** Journals one typed gesture with an explicit timestamp — the removal law
 * (journalOp) with a deterministic clock, so the gate never shares a
 * millisecond between two gestures. */
function journalGesture(engine: LogEngine, op: Op, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    const setKeys = Object.keys(sets);
    const removeKeys = Object.keys(removes);
    if (setKeys.length > 0) engine.append(t, 'human', 'set', path, sets);
    if (removeKeys.length > 0) engine.append(t, 'human', 'remove', path, removes);
  }
  engine.append(t, 'human', 'mark_close', 'doc', {});
}

/** The convergence runtime: one device's reader and writer, one per page. */
export class Rung07Runtime {
  private engine: LogEngine;
  private hist: HistoryEngine;
  private readonly io: PersistIo;
  private readonly call: Call;
  private readonly project: string;
  private readonly now: () => number;

  private constructor(
    engine: LogEngine,
    hist: HistoryEngine,
    io: PersistIo,
    call: Call,
    project: string,
    now: () => number,
  ) {
    this.engine = engine;
    this.hist = hist;
    this.io = io;
    this.call = call;
    this.project = project;
    this.now = now;
  }

  /** Boot from the store: load → replay → rebuild the DAG. A blank store is
   * seeded with the demo document first. Boot never contacts the relay —
   * offline is the default path; a sync is a manual act (T20). Refusals are
   * named and the valid prefix still boots (T23). */
  public static async boot(
    io: PersistIo,
    call: Call,
    project: string,
    now: () => number,
  ): Promise<{ readonly runtime: Rung07Runtime; readonly refusal: Refusal | null }> {
    let doc: string;
    try {
      doc = await loadDocument(io);
    } catch (err) {
      // A corrupt complete line refuses by name at the load boundary (FORMAT
      // §1): the boot survives with the named refusal and an empty log. The
      // rule is the stable `corrupt_log_line` (the same name every seam
      // uses); the byte detail rides in the refusal's path.
      const engine = new LogEngine();
      const hist = new HistoryEngine();
      const runtime = new Rung07Runtime(engine, hist, io, call, project, now);
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      return { runtime, refusal };
    }
    if (doc === '') {
      doc = buildDeviceLog();
      await saveDocument(io, doc);
    }
    const engine = new LogEngine();
    replayLog(doc, engine);
    const hist = new HistoryEngine();
    const refusal = rebuildDag(engine, hist);
    return { runtime: new Rung07Runtime(engine, hist, io, call, project, now), refusal };
  }

  /** The whole log as canonical NDJSON — the bytes a reload replays. */
  public events(): string {
    return this.engine.events();
  }

  /** The document readback: fold of the very log this runtime appends to. */
  public read(): State {
    return foldEvents(this.engine.events());
  }

  /** One wire edit: journals a `w:"human"` write on the value node as ONE
   * typed gesture. A refused write appends zero bytes and names the rule. */
  public wireValue(v: number): Refusal | null {
    return this.journal('rung07:wire', { [VALUE_PATH]: { value: v } });
  }

  /** One point edit: journals a `w:"human"` write on the position node as ONE
   * typed gesture. */
  public pointPosition(x: number, y: number): Refusal | null {
    return this.journal('rung07:point', { [POINT_PATH]: { x, y } });
  }

  /** One generic write: journals a `w:"human"` write on any path as ONE typed
   * gesture — the same journal seam the wire and point verbs use, so a
   * fresh field's undo restores absence, never a fabricated zero. */
  public write(path: string, fields: Record<string, number>): Refusal | null {
    return this.journal(`rung07:write:${path}`, { [path]: fields });
  }

  /** One manual sync act (T20): push the local log through the boot-time
   * relay seam and adopt the merged bytes through the reopen path. */
  public async sync(): Promise<Refusal | null> {
    return this.syncWith(this.call);
  }

  /** Sync through a given transport — the offline/poisoned seams of the gate.
   * A transport that does not answer refuses `relay_unreachable` by name
   * (zero local bytes); a merged log the grammar refuses is refused
   * `replay refused <rule>: <path>` (T23) and the local log never changes. */
  public async syncWith(call: Call): Promise<Refusal | null> {
    let merged: string;
    try {
      merged = await syncProject(call, this.project, this.engine.events());
    } catch (err) {
      if (err instanceof RelayError) {
        return { rule: err.refusal, path: ROOT };
      }
      throw err;
    }
    return this.adopt(merged);
  }

  /** Adopt the merged log through the reopen path: replay into a fresh
   * engine, rebuild the DAG — the merged bytes pass the grammar gate before
   * any byte of the local log changes. A refusal keeps the old engine. A
   * body that is not valid v0.1.0 NDJSON (a lying relay, a torn line) is
   * refused `corrupt_log_line` by name at the parse boundary, exactly as
   * boot's loadDocument does (FORMAT §1) — the rule stays the stable name
   * and the parse detail rides in the path — never an uncaught throw. */
  private async adopt(merged: string): Promise<Refusal | null> {
    const engine = new LogEngine();
    try {
      replayLog(merged, engine);
    } catch (err) {
      engine.free();
      const detail = err instanceof Error ? err.message : 'torn tail';
      return { rule: 'corrupt_log_line', path: detail };
    }
    const hist = new HistoryEngine();
    const refusal = rebuildDag(engine, hist);
    if (refusal !== null) {
      engine.free();
      hist.free();
      return { rule: `replay refused ${refusal.rule}`, path: refusal.path };
    }
    this.engine.free();
    this.hist.free();
    this.engine = engine;
    this.hist = hist;
    await saveDocument(this.io, this.engine.events());
    return null;
  }

  /** One undo: the DAG's inverse, journaled as a `w:"human"` write. The
   * losing write of a same-field conflict stays in the log and in history —
   * undo on either device can reach it (T20 contract). */
  public async undo(): Promise<boolean> {
    const op = this.hist.undo();
    if (op === null) return false;
    journalGesture(this.engine, op, this.now());
    await saveDocument(this.io, this.engine.events());
    return true;
  }

  /** Journal one typed gesture: validate before append, commit to the DAG,
   * persist. A refused write appends zero bytes and names the rule. The
   * inverse restores the true previous value: a never-set field's inverse
   * is `null` (a remove), exactly as golem/index.ts:122 — never a
   * fabricated zero, so undo of a write to a fresh field leaves it absent
   * (lane 25 sweep 5 P2). */
  private journal(name: string, fwd: Readonly<Record<string, Readonly<Record<string, number>>>>): Refusal | null {
    const inv: Record<string, Record<string, number | null>> = {};
    for (const [path, fields] of Object.entries(fwd)) {
      const prior = this.read()[path] ?? {};
      inv[path] = {};
      for (const field of Object.keys(fields)) {
        inv[path]![field] = prior[field] !== undefined ? prior[field] : null;
      }
    }
    const op = hashOp({ name, fwd: fwd as Record<string, Record<string, number | null>>, inv, from: 0, to: 0 });
    const refusal = validateOpAgainstState(this.read(), op);
    if (refusal !== null) return refusal;
    journalGesture(this.engine, op, this.now());
    this.hist.commit(op.name, op);
    void this.persist();
    return null;
  }

  /** The named persist refusal, or null once the store holds the log — the
   * seam the surface reads for its status line. A rejected write is never
   * an unhandled throw (sweep 7 FINDING 1): the in-memory log stays
   * authoritative, the store keeps its last settled snapshot, and the next
   * settle point retries. */
  private persistRefusalValue: Refusal | null = null;

  /** The named persist refusal — null when the store holds the log. */
  public persistRefusal(): Refusal | null {
    return this.persistRefusalValue;
  }

  /** Persist the log through the io seam. Fire-and-forget from the sync
   * journal path (a gesture is journaled synchronously); every awaited act —
   * sync, adoption, undo — awaits it, so a reload after any awaited act
   * replays the same bytes. A rejected write is named `persist_failed` and
   * the next persist retries — a failed save never throws, never loses the
   * in-memory log, and never leaves a half-gesture in the store. */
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
