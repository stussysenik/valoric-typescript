//! apps/rung-05/runtime.ts — the resource runtime (openspec/changes/rung-05,
//! spec §2). Offline by default: a boot is not a fetch — the list renders
//! from the rolled state, and a refresh is a manual act. An adopted snapshot
//! is schema-checked by the seam BEFORE anything is appended, then journaled
//! as ONE typed gesture through the same append path a point-verb edit uses:
//! every row becomes an ordinary node under the list (the row's name is its
//! path), and undo restores the pre-refresh list. A refused act appends zero
//! bytes and names the construct; the last good rows still render. The
//! status read is `idle | loading | ready | refused:<name>` — replaced only
//! by a journaled write or a refusal. A reload replays byte-identically and
//! boots clean (T23 — a refused replay never kills the boot).
//!
//! The same module is the emitted app's runtime import: `mount`, `subscribe`,
//! `listRows`, `listStatus` and `refresh` are the bindings the emitted shell
//! reads — rows and status come from the runtime, never a UI-local shadow
//! list.

import { LogEngine, HistoryEngine, foldEvents, evalAt, hashOp, validateOpAgainstState, RefusalError, type Op, type Refusal, type State } from '../../ts/canvas/binding.ts';
import { loadDocument, saveDocument, replayLog, rebuildDag, type PersistIo } from '../../ts/persist.ts';
import { type ResourceAdapter, type ResourceSnapshot } from '../../ts/resource.ts';
import { LIST_PATH, buildListLog } from './document.ts';

/** The data provider — the seam's boundary. A provider that does not answer
 * THROWS; the refusal is the runtime's `rung05_fetch_failed`, named, zero
 * bytes. */
export type ResourceProvider = () => Promise<ResourceSnapshot>;

/** The status read: replaced only by a journaled write or a refusal. */
export type Rung05Status = 'idle' | 'loading' | 'ready' | `refused:${string}`;

/** A row as the schema types it: the name is the node's path tail, the
 * count is the node's i64 field — both reads of the document, never stored
 * columns in a shadow list. */
export interface Rung05Row {
  readonly name: string;
  readonly count: number;
}

/** The display ref a row carries: kind 1 over the row's count field. */
export function displayPath(path: string): string {
  return `expr/list/${path.slice(LIST_PATH.length + 1)}`;
}

/** The row's document node path: the row's name is its path (DOP — the log
 * holds numbers, strings live in node paths). */
export function rowPath(name: string): string {
  return `${LIST_PATH}/${name}`;
}

/** The rows the document currently holds, in path order. */
function rowsOf(state: State): ReadonlyArray<{ readonly path: string; readonly name: string }> {
  const prefix = `${LIST_PATH}/`;
  return Object.keys(state)
    .filter((p) => p.startsWith(prefix) && !p.slice(prefix.length).includes('/'))
    .toSorted((a, b) => a.localeCompare(b))
    .map((p) => ({ path: p, name: p.slice(prefix.length) }));
}

/** Journals one typed gesture with an explicit timestamp — the removal law
 * (journalOp) with a deterministic clock, so the gate never shares a
 * millisecond between two gestures. An empty field map is a whole-node
 * remove (removal law R1.2). */
function journalGesture(engine: LogEngine, op: Op, t: number): void {
  engine.append(t, 'human', 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    if (Object.keys(fields).length === 0) {
      engine.append(t, 'human', 'remove', path, {});
      continue;
    }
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

/** The resource runtime: the list document's reader and writer, one per app. */
export class Rung05Runtime {
  private readonly engine: LogEngine;
  private readonly hist: HistoryEngine;
  private readonly io: PersistIo;
  private readonly adapter: ResourceAdapter;
  private readonly provider: ResourceProvider;
  private readonly now: () => number;
  private statusState: Rung05Status = 'idle';
  private persistRefusalValue: Refusal | null = null;

  private constructor(
    engine: LogEngine,
    hist: HistoryEngine,
    io: PersistIo,
    adapter: ResourceAdapter,
    provider: ResourceProvider,
    now: () => number,
  ) {
    this.engine = engine;
    this.hist = hist;
    this.io = io;
    this.adapter = adapter;
    this.provider = provider;
    this.now = now;
  }

  /** Boot from the store: load → replay → rebuild the DAG. A blank store
   * builds the list document first. Refusals are named and the valid prefix
   * still boots (T23): a corrupt replay names the first refusing op; a
   * motion/clock construct names `rung05_static`; a corrupt persisted
   * snapshot names the seam's `resource_snapshot_json`. */
  public static async boot(
    io: PersistIo,
    adapter: ResourceAdapter,
    provider: ResourceProvider,
    now: () => number,
  ): Promise<{ readonly runtime: Rung05Runtime; readonly refusal: Refusal | null }> {
    let doc: string;
    try {
      doc = await loadDocument(io);
    } catch (err) {
      // A corrupt complete line refuses by name at the load boundary (FORMAT
      // §1): the boot survives with the named refusal and an empty log — the
      // corrupt document is never touched, never truncated, never overwritten.
      const engine = new LogEngine();
      const hist = new HistoryEngine();
      const runtime = new Rung05Runtime(engine, hist, io, adapter, provider, now);
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      return { runtime, refusal };
    }
    if (doc === '') {
      doc = buildListLog();
      await saveDocument(io, doc);
    }
    const engine = new LogEngine();
    replayLog(doc, engine);
    const hist = new HistoryEngine();
    let refusal = rebuildDag(engine, hist);
    const runtime = new Rung05Runtime(engine, hist, io, adapter, provider, now);
    if (refusal === null) refusal = runtime.staticRefusal();
    if (refusal === null) refusal = runtime.snapshotRefusal();
    return { runtime, refusal };
  }

  /** The named `rung05_static` refusal: a motion/clock construct has no
   * business in a static list document. The valid prefix still boots; the
   * refusal is a name, a path, and zero bytes. */
  private staticRefusal(): Refusal | null {
    for (const p of Object.keys(this.read())) {
      if (p.startsWith('motion:') || p === 'expr/clock') {
        this.statusState = 'refused:rung05_static';
        return { rule: 'rung05_static', path: p };
      }
    }
    return null;
  }

  /** The seam's snapshot read at boot: a corrupt persisted snapshot names
   * `resource_snapshot_json` and the list still renders from the log. */
  private snapshotRefusal(): Refusal | null {
    try {
      this.adapter.read();
      return null;
    } catch {
      this.statusState = 'refused:resource_snapshot_json';
      return { rule: 'resource_snapshot_json', path: LIST_PATH };
    }
  }

  /** The whole log as canonical NDJSON — the bytes a reload replays. */
  public events(): string {
    return this.engine.events();
  }

  /** The document readback: fold of the very log this runtime appends to. */
  public read(): State {
    return foldEvents(this.engine.events());
  }

  /** The status read: `idle | loading | ready | refused:<name>`. A reload is
   * a reload, not a re-fetch — the status boots idle and a refresh is a
   * manual act. */
  public status(): Rung05Status {
    return this.statusState;
  }

  /** The named persist refusal — null when the store holds the log.
   * A rejected write is named `persist_failed` (sweep-7 FINDING 1 class):
   * the in-memory log stays authoritative, the store keeps its last settled
   * snapshot, and the next settle point retries. Never an unhandled throw —
   * the host calls `void refresh()`, so a rejection would otherwise vanish
   * as an unhandled promise rejection. */
  public persistRefusal(): Refusal | null {
    return this.persistRefusalValue;
  }

  /** Persist the log through the io seam. Every awaited act — refresh, undo
   * — awaits it, so a reload after any awaited act replays the same bytes.
   * A rejected write is named and the next persist retries. */
  private async persist(): Promise<void> {
    try {
      await saveDocument(this.io, this.engine.events());
      this.persistRefusalValue = null;
    } catch {
      this.persistRefusalValue = { rule: 'persist_failed', path: LIST_PATH };
    }
  }

  /** The rows, read of the document: each row is an ordinary node under the
   * list — the row's name is its path, the count is its field. The schema's
   * typed projection; a row with no count field reads zero, never throws. */
  public rows(): readonly Rung05Row[] {
    const state = this.read();
    return rowsOf(state).map(({ name, path }) => ({
      name,
      count: state[path]?.['count'] ?? 0,
    }));
  }

  /** One refresh act: provider → seam schema check → ONE journaled gesture
   * (rows become ordinary document nodes, stale rows removed — the adopted
   * snapshot is the whole list, never a second definition) → persist. A
   * provider that does not answer, or a snapshot the seam refuses, appends
   * zero bytes and names the construct; the last good rows still render and
   * the refusal is readable from the status. */
  public async refresh(): Promise<Refusal | null> {
    this.statusState = 'loading';
    let snapshot: ResourceSnapshot;
    try {
      snapshot = await this.provider();
    } catch {
      this.statusState = 'refused:rung05_fetch_failed';
      return { rule: 'rung05_fetch_failed', path: LIST_PATH };
    }
    // The seam's schema check is the gate: no row is journaled before it
    // passes, and a refused snapshot persists nothing (the seam validates
    // before its own write).
    try {
      this.adapter.write(snapshot);
    } catch (err) {
      const rule = err instanceof Error ? err.message : 'resource_snapshot_version_or_shape';
      this.statusState = `refused:${rule}`;
      return { rule, path: LIST_PATH };
    }
    const op = this.adoptionOp(snapshot.rows);
    const refusal = validateOpAgainstState(this.read(), op);
    if (refusal !== null) {
      this.statusState = `refused:${refusal.rule}`;
      return refusal;
    }
    journalGesture(this.engine, op, this.now());
    this.hist.commit(op.name, op);
    await this.persist();
    this.statusState = 'ready';
    return null;
  }

  /** One undo: the DAG's inverse (the refresh's whole-node removals),
   * journaled as a `w: "human"` write. */
  public async undo(): Promise<boolean> {
    const op = this.hist.undo();
    if (op === null) return false;
    journalGesture(this.engine, op, this.now());
    await this.persist();
    this.statusState = 'idle';
    return true;
  }

  /** The adoption op: the adopted snapshot replaces the list. Every row
   * becomes an ordinary node (tag 1) carrying a display ref (kind 1 over the
   * row's count); every row the previous adoption held that the snapshot no
   * longer carries is removed, ref and all, in the same gesture. The inverse
   * restores exactly the rows the gesture displaced (removal law R1.2). */
  private adoptionOp(rows: readonly Readonly<Record<string, unknown>>[]): Op {
    const before = this.read();
    const prior = rowsOf(before);
    const priorByPath = new Map(prior.map((r) => [r.path, true] as const));
    const adopted = new Set(rows.map((row) => rowPath(String(row['name']))));
    const fwd: Record<string, Record<string, number>> = {};
    const inv: Record<string, Record<string, number>> = {};

    for (const row of rows) {
      const path = rowPath(String(row['name']));
      const fields: Record<string, number> = { tag: 1 };
      for (const [field, value] of Object.entries(row)) {
        if (field === 'name') continue;
        if (typeof value === 'number') fields[field] = value;
      }
      const ref = displayPath(path);
      fwd[path] = fields;
      fwd[ref] = { kind: 1, [`target:${path}.count`]: 1 };
      const priorFields = before[path] ?? {};
      inv[path] = priorByPath.has(path) ? priorFields : {};
      inv[ref] = before[ref] ?? {};
    }

    // Stale rows: held by the document, absent from the adopted snapshot.
    for (const { path, name } of prior) {
      if (adopted.has(path)) continue;
      const ref = displayPath(path);
      fwd[path] = {};
      fwd[ref] = {};
      inv[path] = before[path] ?? {};
      inv[ref] = before[ref] ?? {};
      void name;
    }

    return hashOp({ name: 'rung05:refresh', fwd, inv, from: 0, to: 0 });
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}

// -- The emitted app's bindings: one mounted runtime, no shadow list. --

let mounted: Rung05Runtime | null = null;
let rows: readonly Rung05Row[] = [];
let status: Rung05Status = 'idle';
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Mount the booted runtime — the emitted app's first act. Rows and status
 * replace their boot-time reads and every listener re-reads. */
export function mount(runtime: Rung05Runtime): void {
  mounted = runtime;
  rows = runtime.rows();
  status = runtime.status();
  notify();
}

/** The store protocol the emitted shell subscribes to (useSyncExternalStore). */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The rows read — stable reference between journaled writes. */
export function getRowsSnapshot(): readonly Rung05Row[] {
  return rows;
}

/** The status read — a string, so the store protocol compares by value. */
export function getStatusSnapshot(): Rung05Status {
  return status;
}

/** The emitted display read: the folded snapshot's value at the row's expr
 * ref (`expr/list/<name>`, the row-count readback the refresh pins). Total —
 * a refused evaluation renders nothing instead of throwing. */
export function readExpr(exprPath: string): number | null {
  if (mounted === null) return null;
  try {
    return evalAt(mounted.read(), exprPath, 0);
  } catch {
    return null;
  }
}

/** The emitted app's refresh binding: journal the adoption (or the named
 * refusal) through the mounted runtime, then re-read rows and status — the
 * UI renders the runtime's reads, never a shadow list. */
export async function refresh(): Promise<Refusal | null> {
  if (mounted === null) return null;
  rows = mounted.rows();
  status = mounted.status();
  notify();
  const refusal = await mounted.refresh();
  rows = mounted.rows();
  status = mounted.status();
  notify();
  return refusal;
}
