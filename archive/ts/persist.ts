//! The face's binding of the store seam (merge spec: the store is a pure
//! core, I/O lives here). The core never touches a file: read → canonicalize
//! (core) → write. The face holds ONE document, so the shape is path-less —
//! a document store, not a file store. Three bindings of one shape:
//! memory (tests), localStorage (web), Tauri invoke (desktop).

import { canonicalizeLog, coalesceEvents, RefusalError, refusalFromThrown, type LogEngine, type HistoryEngine, type Kind, type Refusal, type Writer } from './canvas/binding.ts';

/**
 * The document store: the raw log text ('' when no document exists yet) in
 * and canonical NDJSON out. Async because the desktop binding is Tauri IPC;
 * the web and memory bindings resolve immediately.
 */
export interface PersistIo {
  read(): Promise<string>;
  write(contents: string): Promise<void>;
}

/** In-memory store — the test seam, and the last-resort fallback. */
export function memoryPersistIo(initial = ''): PersistIo {
  let doc = initial;
  return {
    read: async () => doc,
    write: async (contents) => {
      doc = contents;
    },
  };
}

/** Web store: one localStorage key. Takes the Storage shape so the gate can
 * prove the binding with a fake before the browser is trusted. With projects,
 * the key is per-project (`valoric:doc:<id>`); the legacy default stays. */
export function localStoragePersistIo(storage: Pick<Storage, 'getItem' | 'setItem'> = globalThis.localStorage, key: string = DOC_KEY): PersistIo {
  return {
    read: async () => storage.getItem(key) ?? '',
    write: async (contents) => {
      storage.setItem(key, contents);
    },
  };
}

/** Desktop store: Tauri IPC to the Rust side, which resolves the app-data
 * path and does the fs work. Dynamic import keeps the browser bundle free of
 * the Tauri API module. */
export async function tauriPersistIo(): Promise<PersistIo> {
  const { invoke } = await import('@tauri-apps/api/core');
  const path = await invoke<string>('default_log_path');
  return {
    read: () => invoke<string>('load_log', { path }),
    write: (contents) => invoke<void>('save_log', { path, content: contents }),
  };
}

/** The document key the web store persists under. */
export const DOC_KEY = 'valoric:doc';

/**
 * Pick the strongest store the environment offers: desktop (Tauri) before
 * web (localStorage) before memory (a session that persists nothing — the
 * honest last resort, not a silent guarantee). With projects, the web store
 * is keyed per document; the Tauri seam remains one path per desktop app.
 */
export async function pickPersistIo(key: string = DOC_KEY): Promise<PersistIo> {
  if (typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window) {
    try {
      return await tauriPersistIo();
    } catch {
      // The Tauri context exists but the command failed; fall through.
    }
  }
  if (typeof globalThis.localStorage !== 'undefined') {
    return localStoragePersistIo(globalThis.localStorage, key);
  }
  return memoryPersistIo();
}

/** Load the document: raw bytes → canonical NDJSON. A missing document and
 * a failed read are the same thing — a first run. A torn trailing line is
 * dropped by the core, not by this seam. A corrupt COMPLETE line is a named
 * RefusalError (DOCS/FORMAT.md §1, the strict parse law) — the document
 * exists but is damaged, so this is never a first run and never a silent
 * truncation; the caller renders the refusal (T23). The refusal's rule is
 * the stable `corrupt_log_line` and its path carries the byte offset the
 * core computed — a drifting throw message is never promoted to the rule. */
export async function loadDocument(io: PersistIo): Promise<string> {
  let raw: string;
  try {
    raw = await io.read();
  } catch {
    return '';
  }
  if (raw === '') return '';
  try {
    return canonicalizeLog(raw);
  } catch (err) {
    // The core throws a structured refusal (rule + byte detail, JSON) for
    // a corrupt complete line. Any other thrown value falls back to the
    // stable name — the rule is never a raw message that could drift with
    // the parse vocabulary (the load law, DOCS/FORMAT.md §1).
    throw new RefusalError(refusalFromThrown(err, { rule: 'corrupt_log_line', path: '' }));
  }
}

/** Save the document: events → canonical bytes → the store. The bytes are
 * validated and re-canonicalized before they touch the io, exactly as the
 * store's writeLogFile does for files. */
export async function saveDocument(io: PersistIo, events: string): Promise<void> {
  await io.write(canonicalizeLog(events));
}

/**
 * Replay a canonical log into a fresh engine. `seq` is density, not identity
 * (DOCS/DECISIONS.md T12): the engine reassigns it from the loaded count, so
 * a reopened document is byte-identical to the canonical bytes on disk. The
 * parse is at the document boundary: every line is a canonical record, so a
 * line that does not parse is a corrupt document, refused upstream.
 */
export function replayLog(doc: string, engine: LogEngine): void {
  for (const line of doc.split('\n')) {
    if (line === '') continue;
    const ev = JSON.parse(line) as { t: number; w: Writer; kind: Kind; payload: { path: string; fields: Record<string, number | null> } };
    engine.append(ev.t, ev.w, ev.kind, ev.payload.path, ev.payload.fields);
  }
}

/**
 * Rebuild the version DAG from a replayed log, so a reopened document
 * renders and undoes: the face reads the DAG, never the raw log. The loaded
 * log is canonical, so every coalesced op is valid by construction — a
 * proposal's events were written as one gesture, so the op that coalesces
 * from it validates as a whole tree, never as a partial one. A log the
 * grammar refuses is refused by name: the valid prefix still enters the DAG,
 * the refusing op is the last one committed, and the log itself is never
 * touched — a refusal is a name, a path, and zero bytes.
 */
export function rebuildDag(engine: LogEngine, hist: HistoryEngine): Refusal | null {
  const ops = coalesceEvents(engine.events());
  for (const op of ops) {
    try {
      hist.commit(op.name, op);
    } catch (err) {
      if (err instanceof RefusalError) return err.refusal;
      throw err;
    }
  }
  return null;
}
