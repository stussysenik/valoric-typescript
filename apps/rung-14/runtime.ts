//! apps/rung-14/runtime.ts — the venue-14 runtime (openspec/changes/venues,
//! specs/cad/spec.md §1/§3). One runtime per viewport. The document lives on
//! the caller's disk; boot is a load -> replay -> gate, never a sync. An
//! import (STEP/DWG bytes) journals its writes as ONE gesture through the
//! standard writer (`w:"import"`), gated against the extended matrix set
//! before a byte lands — nothing dropped, nothing guessed, and the refusal
//! names the construct. A viewport edit journals the same events a point-verb
//! edit uses (`w:"human"`, one gesture) and is undoable across the DAG. The
//! runtime holds no second model of the document: reads go through the
//! engine's own fold (venue14_second_model refused by construction).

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
import { ROOT, POINT_NS, REFUSAL_NAMES, gateGeometry, journalImport, type ImportWrite } from './document.ts';
import { parseStep, parseDwg, type ImportResult } from './import.ts';

/** One projected geometry node the viewport renders. */
export interface ViewportPoint {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly z?: number;
}

export interface ViewportEdge {
  readonly id: number;
  readonly from: number;
  readonly to: number;
}

/** The viewport projection: a deterministic read of the folded state
 * through the typed seam — geometry and constraint reads, never a parallel
 * model. */
export interface ViewportData {
  readonly points: readonly ViewportPoint[];
  readonly edges: readonly ViewportEdge[];
  readonly constraints: readonly { readonly path: string; readonly field: string; readonly value: number }[];
}

/** The venue runtime: one viewport's reader, importer, and writer. */
export class Rung14Runtime {
  private engine: LogEngine;
  private hist: HistoryEngine;
  private readonly io: PersistIo;
  private readonly now: () => number;
  private persistRefusalValue: Refusal | null = null;

  private constructor(engine: LogEngine, hist: HistoryEngine, io: PersistIo, now: () => number) {
    this.engine = engine;
    this.hist = hist;
    this.io = io;
    this.now = now;
  }

  /** Boot from the store: load -> replay -> rebuild the DAG. A blank store
   * boots an EMPTY venue (the document is what imports write). A corrupt
   * complete line refuses by name at the load boundary and the valid prefix
   * still boots (T23). */
  public static async boot(
    io: PersistIo,
    now: () => number,
  ): Promise<{ readonly runtime: Rung14Runtime; readonly refusal: Refusal | null }> {
    let doc: string;
    try {
      doc = await loadDocument(io);
    } catch (err) {
      const engine = new LogEngine();
      const hist = new HistoryEngine();
      const runtime = new Rung14Runtime(engine, hist, io, now);
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      return { runtime, refusal };
    }
    const engine = new LogEngine();
    replayLog(doc, engine);
    const hist = new HistoryEngine();
    const refusal = rebuildDag(engine, hist);
    return { runtime: new Rung14Runtime(engine, hist, io, now), refusal };
  }

  /** The whole log as canonical NDJSON — the bytes a reload replays. */
  public events(): string {
    return this.engine.events();
  }

  /** The folded state the viewport projects — the fold of the very log this
   * runtime journals to. No second model (venue14_second_model refused by
   * construction). */
  public read(): State {
    return foldEvents(this.engine.events());
  }

  /** Import STEP bytes: journal the ordered writes as ONE gesture
   * (`w:"import"`), gated against the extended matrix set before a byte
   * lands. Deterministic: identical bytes -> identical events, twice. A
   * construct with no document node refuses `venue14_unmappable_construct`;
   * the geometry/constraint gate refuses `venue14_geometry_kind` /
   * `rung09_constraint_kind` — zero bytes in every case. */
  public async importStep(bytes: string, t: number): Promise<Refusal | null> {
    return this.importResult(parseStep(bytes), t);
  }

  /** Import DWG bytes (the frozen first-rung subset), same seam. */
  public async importDwg(bytes: string, t: number): Promise<Refusal | null> {
    return this.importResult(parseDwg(bytes), t);
  }

  private async importResult(result: ImportResult, t: number): Promise<Refusal | null> {
    if (!result.ok) return result.refusal;
    const state = this.read();
    const candidate: Record<string, Record<string, number>> = {};
    for (const [path, fields] of Object.entries(state)) {
      candidate[path] = { ...fields };
    }
    candidate[ROOT] = { ...candidate[ROOT], tag: 0 };
    for (const write of result.writes) {
      candidate[write.path] = { ...candidate[write.path], ...write.fields };
    }
    const gate = gateGeometry(candidate);
    if (gate !== null) return gate;
    const writes: readonly ImportWrite[] = result.writes;
    const op = this.opFromWrites(writes, 'venue14:import', state);
    const refusal = validateOpAgainstState(state, op);
    if (refusal !== null) return refusal;
    journalImport(this.engine, t, writes);
    this.hist.commit(op.name, op);
    await this.persist();
    return this.persistRefusalValue;
  }

  /** One viewport edit: move a point — journals the SAME events a point-verb
   * edit uses (`w:"human"`, one gesture). A mutation that is not a document
   * event — a write outside the venue's document, or a move of a point that
   * is not in the document — refuses `venue14_viewport_mutation`. */
  public async movePoint(id: number, x: number, y: number, t: number): Promise<Refusal | null> {
    const state = this.read();
    const path = `${POINT_NS}/${id}`;
    if (state[path] === undefined) {
      return { rule: 'venue14_viewport_mutation', path };
    }
    const op = hashOp({
      name: `venue14:move:${id}`,
      fwd: { [path]: { x, y } },
      inv: { [path]: { x: state[path]!['x'] ?? 0, y: state[path]!['y'] ?? 0 } },
      from: 0,
      to: 0,
    });
    const refusal = validateOpAgainstState(state, op);
    if (refusal !== null) return refusal;
    journalGesture(this.engine, 'human', op, t);
    this.hist.commit(op.name, op);
    await this.persist();
    return this.persistRefusalValue;
  }

  /** The raw write seam for the gate: a write outside the venue's document
   * (`rung14/**`) is a mutation that is not a document event
   * (`venue14_viewport_mutation`), zero bytes. */
  public async journalRaw(path: string, fields: Readonly<Record<string, number>>, t: number): Promise<Refusal | null> {
    if (!path.startsWith(`${ROOT}/`)) {
      return { rule: 'venue14_viewport_mutation', path };
    }
    const state = this.read();
    const candidate = { ...state, [path]: { ...state[path], ...fields } };
    const gate = gateGeometry(candidate);
    if (gate !== null) return gate;
    const op = hashOp({
      name: `venue14:raw:${path}`,
      fwd: { [path]: { ...fields } },
      inv: { [path]: Object.fromEntries(Object.keys(fields).map((f) => [f, state[path]?.[f] ?? null])) },
      from: 0,
      to: 0,
    });
    const refusal = validateOpAgainstState(state, op);
    if (refusal !== null) return refusal;
    journalGesture(this.engine, 'human', op, t);
    this.hist.commit(op.name, op);
    await this.persist();
    return this.persistRefusalValue;
  }

  /** Undo through the DAG, journaling the effect the DAG just applied (the
   * removal law) — an undone import/edit is replayed by a reload as undone. */
  public async undo(t: number): Promise<Refusal | null> {
    const op = this.hist.undo();
    if (op === null) return null;
    journalGesture(this.engine, 'human', op, t);
    await this.persist();
    return this.persistRefusalValue;
  }

  /** The geometry gate over the current fold: every node is inside the
   * extended matrix set and every constraint the solver can express. */
  public gate(): Refusal | null {
    return gateGeometry(this.read());
  }

  /** The viewport projection: a deterministic read of the folded state
   * through the typed seam — never a parallel model. */
  public viewport(): ViewportData {
    const state = this.read();
    const points: ViewportPoint[] = [];
    const edges: ViewportEdge[] = [];
    const constraints: ViewportData['constraints'] = [];
    for (const path of Object.keys(state).toSorted()) {
      if (path.startsWith(`${POINT_NS}/`)) {
        const id = Number(path.slice(`${POINT_NS}/`.length));
        const node = state[path] ?? {};
        const point: ViewportPoint = { id, x: node['x'] ?? 0, y: node['y'] ?? 0 };
        if (node['z'] !== undefined) point.z = node['z'];
        points.push(point);
        for (const field of ['eq', 'prop', 'min', 'max'] as const) {
          if (node[field] !== undefined) constraints.push({ path, field, value: node[field]! });
        }
      } else if (path.startsWith(`${ROOT}/geometry/edge/`)) {
        const id = Number(path.slice(`${ROOT}/geometry/edge/`.length));
        const node = state[path] ?? {};
        edges.push({ id, from: node['from'] ?? 0, to: node['to'] ?? 0 });
      }
    }
    return { points: points.toSorted((a, b) => a.id - b.id), edges: edges.toSorted((a, b) => a.id - b.id), constraints };
  }

  /** Persist the canonical log through the io seam (the sweep-7 law): every
   * awaited act awaits it; a rejected write is named `persist_failed` and the
   * next persist retries. */
  private async persist(): Promise<void> {
    try {
      await saveDocument(this.io, this.engine.events());
      this.persistRefusalValue = null;
    } catch {
      this.persistRefusalValue = { rule: 'persist_failed', path: ROOT };
    }
  }

  /** The op an import writes: one gesture over the ordered writes plus the
   * root (the gesture's own first write), with the inverse drawn from the
   * prior fold (null-for-absence). */
  private opFromWrites(writes: readonly ImportWrite[], name: string, state: State): Op {
    const fwd: Record<string, Record<string, number>> = {};
    const inv: Record<string, Record<string, number | null>> = {};
    const all = [{ path: ROOT, fields: { tag: 0 } as Readonly<Record<string, number>> }, ...writes];
    for (const write of all) {
      fwd[write.path] = { ...write.fields };
      const prior = state[write.path] ?? {};
      const invFields: Record<string, number | null> = {};
      for (const field of Object.keys(write.fields)) {
        invFields[field] = prior[field] !== undefined ? prior[field] : null;
      }
      inv[write.path] = invFields;
    }
    return hashOp({ name, fwd, inv, from: 0, to: 0 });
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}

/** Journal one op as ONE gesture (the one journaling law, removal §4.2). */
function journalGesture(engine: LogEngine, writer: 'human' | 'import', op: Op, t: number): void {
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

export { REFUSAL_NAMES };
