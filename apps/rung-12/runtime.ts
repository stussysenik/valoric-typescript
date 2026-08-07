//! apps/rung-12/runtime.ts — the rung-12 runtime (openspec/changes/rung-12,
//! specs/game/spec.md §3). One runtime per game page. The document lives on
//! the caller's disk; boot is a load -> replay -> gate, never a sync. Every
//! input journals through the standard writer — one typed gesture, the same
//! verbs a point-verb edit uses — so undo and replay hold inside the game,
//! and replaying the log reproduces the folded state the game is running.
//! The runtime holds no second model of the document: the log is the memory
//! (rung12_second_model refused by construction — this file never folds into
//! a game-side tree; reads go through the engine's own fold).

import {
  LogEngine,
  HistoryEngine,
  foldEvents,
  hashOp,
  validateOpAgainstState,
  RefusalError,
  type Refusal,
} from '../../ts/canvas/binding.ts';
import { loadDocument, saveDocument, replayLog, rebuildDag, type PersistIo } from '../../ts/persist.ts';
import { ROOT, BOX_1, BOX_2, INPUT, CLOCK, buildGameDocument, gateKinds } from './document.ts';
import { refuseHaxeImport } from '../../ts/adapters/haxe/emit.ts';

/** The rung's named refusal paths, kept as a closed list for REFUSALS.md. */
export const REFUSAL_NAMES = [
  'game_only_kind',
  'rung12_physics',
  'rung12_haxe_import',
  'rung12_schema_edit',
  'rung12_second_model',
  'unregistered_source',
] as const;

function journalGesture(engine: LogEngine, op: Parameters<typeof hashOp>[0], t: number): void {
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

/** One input act: journal a typed gesture through the standard writer. The
 * fold after the gesture is the state the game runs; replaying the log
 * reproduces it. A gesture whose fields carry a game-only kind is refused
 * `game_only_kind` (or `rung12_schema_edit` when the write extends the scene
 * with a path outside the document's closed set) with zero bytes. The kind
 * gate runs on the CANDIDATE state — the write that introduces the offending
 * kind is the write that refuses. */
function journalInput(
  engine: LogEngine,
  t: number,
  path: string,
  fields: Readonly<Record<string, number>>,
): Refusal | null {
  const current = foldEvents(engine.events());
  const prior = current[path] ?? {};
  const inv: Record<string, number | null> = {};
  for (const field of Object.keys(fields)) {
    inv[field] = prior[field] !== undefined ? prior[field] : null;
  }
  const op = hashOp({ name: `rung12:input:${path}`, fwd: { [path]: fields }, inv: { [path]: inv }, from: 0, to: 0 });
  const refusal = validateOpAgainstState(current, op);
  if (refusal !== null) return refusal;
  const candidate = { ...current, [path]: { ...prior, ...fields } };
  const gate = gateKinds(candidate);
  if (gate.refusal !== null) return gate.refusal;
  const closed =
    path.startsWith(`${ROOT}/`) || path.startsWith(`motion:${ROOT}/`) || path === CLOCK;
  if (!closed) {
    return { rule: 'rung12_schema_edit', path };
  }
  journalGesture(engine, op, t);
  return null;
}

/** The rung runtime: one game page's reader and writer. */
export class Rung12Runtime {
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
   * seeded with the game scene first. A corrupt complete line refuses by name
   * at the load boundary and the valid prefix still boots (T23). */
  public static async boot(
    io: PersistIo,
    now: () => number,
  ): Promise<{ readonly runtime: Rung12Runtime; readonly refusal: Refusal | null }> {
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
      const runtime = new Rung12Runtime(engine, hist, io, now);
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      return { runtime, refusal };
    }
    if (doc === '') {
      const engine = new LogEngine();
      buildGameDocument(engine, now());
      doc = engine.events();
      engine.free();
      await saveDocument(io, doc);
    }
    const engine = new LogEngine();
    replayLog(doc, engine);
    const hist = new HistoryEngine();
    const refusal = rebuildDag(engine, hist);
    return { runtime: new Rung12Runtime(engine, hist, io, now), refusal };
  }

  /** The whole log as canonical NDJSON — the bytes a reload replays. */
  public events(): string {
    return this.engine.events();
  }

  /** The state the game is running: the fold of the very log the game journals
   * to. The game runtime never holds a second model — reads go through the
   * engine's fold (rung12_second_model refused by construction). */
  public read(): Readonly<Record<string, Readonly<Record<string, number>>>> {
    return foldEvents(this.engine.events());
  }

  /** One game input: a typed gesture through the standard writer. */
  public input(name: string, key: number, value: number): Refusal | null {
    return journalInput(this.engine, this.now(), INPUT, { key, value });
  }

  /** One clock tick (the one clock law, play.ts): whole milliseconds, never
   * below zero. The game loop journals ticks like the face's play page. */
  public clockTick(deltaMs: number): Refusal | null {
    const prev = this.read()[CLOCK]?.['value'] ?? 0;
    const next = Math.max(0, Math.round(prev + deltaMs));
    if (next === prev) return null;
    return journalInput(this.engine, this.now(), CLOCK, { value: next });
  }

  /** Move box 1 — the game's movement verb, journaled through the standard
   * writer so undo and replay hold inside the game. */
  public moveBox(dx: number, dy: number): Refusal | null {
    const prior = this.read()[BOX_1] ?? {};
    return journalInput(this.engine, this.now(), BOX_1, {
      x: (prior['x'] ?? 0) + dx,
      y: (prior['y'] ?? 0) + dy,
    });
  }

  /** Haxe import is refused by name, zero bytes: the sibling repo is
   * read-only from here (T2); this rung emits, it never parses Haxe. */
  public importHaxe(): Refusal {
    return refuseHaxeImport();
  }

  /** The schema-edit refusal seam: a write outside the closed path set
   * (`rung12/**`, `motion:rung12/**`, `expr/clock`) refuses
   * `rung12_schema_edit` with zero bytes. Exposed for the gate; the game's
   * own verbs (input, moveBox, clockTick) are closed by construction. */
  public journalRaw(path: string, fields: Readonly<Record<string, number>>, t: number): Refusal | null {
    return journalInput(this.engine, t, path, fields);
  }

  /** The rung's game-only kind gate over the current fold. */
  public gate(): Refusal | null {
    return gateKinds(this.read()).refusal;
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}

export { BOX_2 };
