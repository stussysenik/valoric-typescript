//! apps/rung-15/runtime.ts — the venue-15 runtime (openspec/changes/venues,
//! specs/commerce/spec.md §2). One runtime per venue page. The document lives
//! on the caller's disk; boot is a load -> replay -> gate, never a sync.
//! Every edit journals through the standard writer — one typed gesture, the
//! same verbs a point-verb edit uses — so undo and replay hold inside the
//! venue, and replaying the log reproduces the folded state the venue runs.
//! The runtime holds no second model of the document: the log is the memory
//! (venue15_second_model refused by construction — reads go through the
//! engine's own fold). Publish rides the rung-10 pack seam verbatim: the
//! rendered site is an asset, the artifact is fingerprint-pinned and
//! preview-fold-equal, and the pack's named throws (publish_preview_drift,
//! publish_version_not_document_data) become named refusals with zero bytes.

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
import { createPublishArtifact, type PublishInput } from '../../ts/publish.ts';
import type { State } from '../../ts/index.ts';
import { buildStorefrontDocument, gateStorefront, ROOT } from './document.ts';
import { emitStorefrontSite } from './emit.ts';

/** The venue's named refusal paths, kept as a closed list for REFUSALS.md. */
export const REFUSAL_NAMES = [
  'venue15_unrenderable_construct',
  'venue15_second_model',
  'venue15_render_dependency',
  'publish_preview_drift',
  'publish_fingerprint_mismatch',
] as const;

/** The pack's named throw -> the seam's named refusal, byte-neutral. A throw
 * outside the pack's closed rules is not the pack's — it rethrows (the
 * boundary never guesses a rule name). */
function packRefusal(err: unknown): Refusal {
  if (err instanceof Error) {
    const rule = err.message;
    if (
      rule === 'publish_preview_drift' ||
      rule === 'publish_version_not_document_data' ||
      rule === 'publish_fingerprint_mismatch' ||
      rule === 'publish_invalid_header' ||
      rule === 'publish_truncated' ||
      rule === 'publish_invalid_manifest' ||
      rule === 'publish_unexpected_bytes'
    ) {
      return { rule, path: '' };
    }
  }
  throw err;
}

/** The venue runtime: one page's reader, writer, and publisher. */
export class Rung15Runtime {
  private engine: LogEngine;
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

  /** Boot from the store: load -> replay -> rebuild the DAG. A blank store is
   * seeded with the storefront document first. A corrupt complete line
   * refuses by name at the load boundary and the valid prefix still boots
   * (T23). */
  public static async boot(
    io: PersistIo,
    now: () => number,
  ): Promise<{ readonly runtime: Rung15Runtime; readonly refusal: Refusal | null }> {
    let doc: string;
    let seeded = false;
    try {
      doc = await loadDocument(io);
    } catch (err) {
      // A corrupt complete line refuses by name at the load boundary (FORMAT
      // §1): the boot survives with the named refusal and an empty log. The
      // rule is the stable `corrupt_log_line`; the byte detail rides in the
      // refusal's path.
      const engine = new LogEngine();
      const hist = new HistoryEngine();
      const runtime = new Rung15Runtime(engine, hist, io, now);
      const refusal = err instanceof RefusalError ? err.refusal : { rule: 'corrupt_log_line', path: '' };
      return { runtime, refusal };
    }
    if (doc === '') {
      const engine = new LogEngine();
      buildStorefrontDocument(engine, now());
      doc = engine.events();
      engine.free();
      seeded = true;
    }
    const engine = new LogEngine();
    replayLog(doc, engine);
    const hist = new HistoryEngine();
    const runtime = new Rung15Runtime(engine, hist, io, now);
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

  /** The state the venue runs: the fold of the very log the venue journals
   * to. The runtime never holds a second model — reads go through the
   * engine's fold (venue15_second_model refused by construction). */
  public read(): Readonly<Record<string, Readonly<Record<string, number>>>> {
    return foldEvents(this.engine.events());
  }

  /** The last persist outcome. Cleared on a successful save; named
   * `persist_failed` when the store rejected the write (the sweep-7
   * io-failure law): the in-memory log stays authoritative, the store keeps
   * its last settled snapshot, and the next act retries. */
  public persistRefusal(): Refusal | null {
    return this.persistRefusalValue;
  }

  /** Persist the log through the io seam. Every awaited act — price edit,
   * boot seed — awaits it, so a reload after any awaited act replays the
   * same bytes. A rejected write is named and the next persist retries. */
  private async persist(): Promise<void> {
    try {
      await saveDocument(this.io, this.engine.events());
      this.persistRefusalValue = null;
    } catch {
      this.persistRefusalValue = { rule: 'persist_failed', path: ROOT };
    }
  }

  /** One price edit on a product: a typed gesture through the standard
   * writer. A write outside the storefront's closed construct set refuses
   * `venue15_unrenderable_construct` with zero bytes (the kind gate runs on
   * the CANDIDATE state — the write that introduces the offending construct
   * is the write that refuses). */
  public async setPrice(path: string, priceCents: number): Promise<Refusal | null> {
    const state = this.read();
    const candidate = { ...state, [path]: { ...state[path], price: priceCents } };
    const gate = gateStorefront(candidate);
    if (gate !== null) return gate;
    const prior = state[path] ?? {};
    const op = hashOp({
      name: `venue15:price:${path}`,
      fwd: { [path]: { price: priceCents } },
      inv: { [path]: { price: prior['price'] !== undefined ? prior['price'] : null } },
      from: 0,
      to: 0,
    });
    const refusal = validateOpAgainstState(state, op);
    if (refusal !== null) return refusal;
    this.engine.append(this.now(), 'human', 'mark_open', 'doc', {});
    this.engine.append(this.now(), 'human', 'set', path, { price: priceCents });
    this.engine.append(this.now(), 'human', 'mark_close', 'doc', {});
    await this.persist();
    return this.persistRefusalValue;
  }

  /** Publish the rendered site through the rung-10 pack seam, verbatim: the
   * artifact is fingerprint-pinned and preview-fold-equal; the pack's named
   * throws become named refusals with zero bytes. The preview defaults to
   * the current fold — the artifact is the preview, not a second drawing of
   * it; a caller-spelled drifted preview refuses `publish_preview_drift`. */
  public publish(
    preview: State = foldEvents(this.engine.events()),
  ): { readonly artifact: Uint8Array | null; readonly site: string; readonly preview: State; readonly refusal: Refusal | null } {
    const state = this.read();
    const site = emitStorefrontSite(state);
    try {
      const input: PublishInput = {
        projectId: 'venue15',
        target: 'commerce',
        log: this.engine.events(),
        assets: { 'index.html': new TextEncoder().encode(site) },
        preview,
      };
      const artifact = createPublishArtifact(input);
      return { artifact, site, preview, refusal: null };
    } catch (err) {
      return { artifact: null, site, preview, refusal: packRefusal(err) };
    }
  }

  /** The storefront gate over the current fold. */
  public gate(): Refusal | null {
    return gateStorefront(this.read());
  }

  public free(): void {
    this.engine.free();
    this.hist.free();
  }
}
