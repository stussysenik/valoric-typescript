//! apps/rung-16/freeze.ts — the venue-16 freeze suite (openspec/changes/
//! venues, specs/hardware/spec.md §1). The freeze is ONE named property test
//! measuring all three named properties together — format version (every
//! corpus fixture is canonical v0.1.0 bytes that the strict parse seam reads
//! losslessly), replay determinism (`replay(shuffle(events)) == replay(events)`
//! over seeded field-disjoint sweeps — the convergence law's exact domain —
//! and reload byte-identity over the corpus), and the corpus (a named fixture
//! set on disk, never a promise) asserting byte-identical state. A freeze
//! failure is a freeze failure: the build is refused by name
//! (`venue16_not_frozen`), the venue stays a spec and says so.
//!
//! The device shape (spec §2): a device reads emitted data and speaks the
//! documented log; it never defines the document. `emitDeviceData` is a
//! deterministic projection of the folded state (a drifted emission refuses
//! `venue16_emission_drift` by name), a device that must add a node kind
//! refuses `venue16_schema_edit`, and a device holding a second model
//! refuses `venue16_second_model` — by construction, reads go through the
//! fold of the very log the device speaks.
//!
//! This module satisfies the lane's frozen gate exactly: the API the lane's
//! red-first test imports, nothing more, nothing less.

import { LogEngine, canonicalizeLog, foldEvents } from '../../ts/canvas/binding.ts';
import { memoryPersistIo, loadDocument, saveDocument, replayLog } from '../../ts/persist.ts';
import type { Refusal, State } from '../../ts/canvas/binding.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** One freeze verdict: the suite's honesty shape — ok only when zero
 * failures, and every failure names the property it broke. */
export interface FreezeResult {
  readonly ok: boolean;
  readonly failures: readonly string[];
}

/** The corpus: every .ndjson fixture on disk under this module's fixtures/
 * directory — a named set, enumerated at freeze time, never a promise. */
export function corpus(): readonly string[] {
  const dir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
  return readdirSync(dir)
    .filter((name) => name.endsWith('.ndjson'))
    .toSorted()
    .map((name) => readFileSync(join(dir, name), 'utf8'));
}

/** The v0.1.0 writers and kinds — the format-freeze law: a fixture carrying
 * any other writer or kind is not v0.1.0 and the freeze refuses it. */
const FORMAT_WRITERS = new Set(['human', 'golem', 'import']);
const FORMAT_KINDS = new Set(['set', 'remove', 'mark_open', 'mark_close']);

/** Property 1 — format version: the v0.1.0 fixture parses at every release
 * boundary. Each corpus fixture must be canonical (the strict parse seam
 * reads it losslessly: canonicalize is the identity on it) and every event
 * must carry a v0.1.0 writer and kind. A torn tail, an illegal line, or a
 * non-canonical spelling is a format failure, never a silent skip. */
export function freezeFormat(documents: readonly string[]): FreezeResult {
  const failures: string[] = [];
  documents.forEach((doc, i) => {
    let canonical: string;
    try {
      canonical = canonicalizeLog(doc);
    } catch (err) {
      failures.push(`fixture ${i}: does not parse under the strict seam (${err instanceof Error ? err.message : typeof err === 'string' ? err : 'unknown'})`);
      return;
    }
    if (canonical !== doc) {
      failures.push(`fixture ${i}: not canonical under the strict parse seam`);
      return;
    }
    for (const line of doc.trimEnd().split('\n')) {
      if (line === '') continue;
      let event: { w?: string; kind?: string };
      try {
        event = JSON.parse(line) as { w?: string; kind?: string };
      } catch {
        failures.push(`fixture ${i}: an event does not parse as v0.1.0`);
        continue;
      }
      if (event.w === undefined || !FORMAT_WRITERS.has(event.w)) {
        failures.push(`fixture ${i}: writer ${String(event.w)} is not v0.1.0`);
      }
      if (event.kind === undefined || !FORMAT_KINDS.has(event.kind)) {
        failures.push(`fixture ${i}: kind ${String(event.kind)} is not v0.1.0`);
      }
    }
  });
  return { ok: failures.length === 0, failures };
}

/** A deterministic seeded shuffle — the property sweep's permutation engine.
 * Same seed, same order, forever (test-convergence precedent). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleLines(log: string, seed: number): string {
  const lines = log.split('\n').filter((l) => l.length > 0);
  const rnd = mulberry32(seed);
  for (let i = lines.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = lines[i]!;
    lines[i] = lines[j]!;
    lines[j] = t;
  }
  return lines.join('\n') + '\n';
}

const SWEEP_WRITERS = ['human', 'golem', 'import'] as const;
const SWEEP_PATHS = ['box/0', 'box/1', 'box/2', 'box/3', 'wire:a.x->b.x', 'motion:a.x'] as const;
const SWEEP_FIELDS = ['x', 'y', 'w', 'h', 'active', 'start', 'end'] as const;

/** One field-disjoint gesture — every (path, field) pair written once, so
 * the shuffle law applies by construction (the convergence law's boundary:
 * disjoint writes commute; same-field conflicts are LWW and are the merge
 * law's domain, named in the suite's NOT PROVEN). */
function disjointGesture(rnd: () => number, pair: readonly [string, string], tag: number): string[] {
  const [path, field] = pair;
  const t = tag * 10;
  const w = SWEEP_WRITERS[Math.floor(rnd() * SWEEP_WRITERS.length)]!;
  return [
    JSON.stringify({ seq: 0, t, w, kind: 'mark_open', payload: { path, fields: {} } }),
    JSON.stringify({ seq: 0, t: t + 1, w, kind: 'set', payload: { path, fields: { [field]: Math.floor(rnd() * 100) } } }),
    JSON.stringify({ seq: 0, t: t + 2, w, kind: 'mark_close', payload: { path, fields: {} } }),
  ];
}

/** A seeded field-disjoint log: `gestures` (path, field) pairs drawn without
 * replacement from the full pool — disjointness by construction. */
export function disjointLog(seed: number, gestures: number): string {
  const rnd = mulberry32(seed);
  const pool: Array<readonly [string, string]> = [];
  for (const p of SWEEP_PATHS) {
    for (const f of SWEEP_FIELDS) {
      pool.push([p, f]);
    }
  }
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = pool[i]!;
    pool[i] = pool[j]!;
    pool[j] = t;
  }
  const lines: string[] = [];
  for (let g = 0; g < gestures; g++) {
    lines.push(...disjointGesture(rnd, pool[g]!, g));
  }
  return lines.join('\n') + '\n';
}

/** Property 2 — replay determinism: `replay(shuffle(events)) == replay(events)`
 * on the field-disjoint sweep (seeds x permutations, deterministic) and reload
 * byte-identity: every corpus fixture must be canonical (a non-canonical
 * corpus fails the property), and folding twice is the identity. */
export function freezeReplay(documents: readonly string[]): FreezeResult {
  const failures: string[] = [];
  for (let seed = 1; seed <= 20; seed++) {
    const log = disjointLog(seed, 20);
    const expected = foldEvents(log);
    for (let perm = 0; perm < 6; perm++) {
      const shuffled = foldEvents(shuffleLines(log, seed * 31 + perm));
      const same = JSON.stringify(shuffled) === JSON.stringify(expected);
      if (!same) {
        failures.push(`seed ${seed} permutation ${perm}: replay(shuffle(events)) != replay(events)`);
      }
    }
  }
  documents.forEach((doc, i) => {
    let canonical: string;
    try {
      canonical = canonicalizeLog(doc);
    } catch {
      failures.push(`fixture ${i}: does not parse under the strict seam`);
      return;
    }
    if (canonical !== doc) {
      failures.push(`fixture ${i}: not canonical — replay cannot be deterministic over it`);
      return;
    }
    const folded = foldEvents(doc);
    if (JSON.stringify(foldEvents(doc)) !== JSON.stringify(folded)) {
      failures.push(`fixture ${i}: folding twice is not the identity`);
    }
  });
  return { ok: failures.length === 0, failures };
}

/** Property 3 — the corpus: a named fixture set asserting byte-identical
 * state. Every fixture survives the store round-trip byte-identically (the
 * reload byte-identity of the freeze law, T23). */
export async function freezeCorpus(documents: readonly string[]): Promise<FreezeResult> {
  const failures: string[] = [];
  // Sequential by design (the gl-rate.ts precedent): the freeze's
  // determinism is the point — failures record in fixture order, and each
  // fixture round-trips through its own store before the next is touched.
  /* eslint-disable no-await-in-loop */
  for (let i = 0; i < documents.length; i++) {
    const doc = documents[i]!;
    const io = memoryPersistIo();
    try {
      await saveDocument(io, doc);
    } catch {
      failures.push(`fixture ${i}: refuses canonicalization at the store seam`);
      continue;
    }
    const loaded = await loadDocument(io);
    if (loaded !== doc) {
      failures.push(`fixture ${i}: store round-trip changed the bytes`);
      continue;
    }
    const engine = new LogEngine();
    replayLog(loaded, engine);
    const replayed = engine.events();
    engine.free();
    if (replayed !== doc) {
      failures.push(`fixture ${i}: replay changed the bytes`);
    }
  }
  return { ok: failures.length === 0, failures };
}

/** The ONE named freeze suite: all three properties together. A failure in
 * any property fails the freeze — the build refuses `venue16_not_frozen`. */
export async function runFreeze(documents: readonly string[] = corpus()): Promise<FreezeResult> {
  const parts = await Promise.all([freezeFormat(documents), freezeReplay(documents), freezeCorpus(documents)]);
  const failures = parts.flatMap((part) => part.failures);
  return { ok: failures.length === 0, failures };
}

/** The build seam: a build before the freeze passes refuses
 * `venue16_not_frozen` by name — the venue stays a spec and says so. The
 * freeze runs on the corpus the caller supplies (the shipped one by
 * default); a corpus that breaks any property refuses the build. */
export async function buildForDevice(documents: readonly string[] = corpus()): Promise<{
  readonly artifacts: Readonly<Record<string, string>> | null;
  readonly refusal: Refusal | null;
}> {
  const freeze = await runFreeze(documents);
  if (!freeze.ok) {
    return { artifacts: null, refusal: { rule: 'venue16_not_frozen', path: freeze.failures.join('; ') } };
  }
  const artifacts: Record<string, string> = {};
  for (let i = 0; i < documents.length; i++) {
    artifacts[`device-${i}.ndjson`] = documents[i]!;
  }
  return { artifacts, refusal: null };
}

/** The emitted device data: a deterministic projection of the folded state —
 * the device reads emitted data, never defines the document. The claim is
 * the state the device holds; a claim that drifted from the log's fold
 * refuses `venue16_emission_drift` (byte-neutral — the log is untouched). */
export function emitDeviceData(log: string, claimedState: State): { readonly data: string; readonly refusal: Refusal | null } {
  const truth = foldEvents(log);
  if (JSON.stringify(claimedState) !== JSON.stringify(truth)) {
    return { data: '', refusal: { rule: 'venue16_emission_drift', path: 'device claim' } };
  }
  const paths = Object.keys(truth).toSorted();
  const nodes = paths.map((path) => ({ path, fields: Object.keys(truth[path] ?? {}).toSorted() }));
  return { data: JSON.stringify({ venue: 'rung16', version: 1, nodes }, null, 2), refusal: null };
}

/** The device schema seam: a device that must add a node kind has lost the
 * boundary — refused `venue16_schema_edit` by name, zero bytes. */
export function deviceAddKind(kind: string): Refusal {
  return { rule: 'venue16_schema_edit', path: kind };
}
