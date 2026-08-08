//! Lane: corpus-journal (openspec/changes/agentic-loop/, batch 1). One
//! deterministic record per generation and per reveal; a reveal naming no
//! mechanism refuses (`loop_unmechanized`) with zero bytes. The corpus
//! directory is this lane's alone. No wall-clock: timestamps are record
//! inputs; the file name derives from the record's timestamp in UTC.

import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const MECHANISMS = ['prompt', 'gate', 'spec-requirement', 'refusal-rule', 'brief'];
export const VERDICTS = ['accepted', 'refused', 'pending'];

/** Stable serialization: sorted keys, one trailing newline — the same
 * inputs always produce the same bytes. */
export function serialize(record) {
  const ordered = Object.fromEntries(
    Object.entries(record).toSorted(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  return `${JSON.stringify(ordered)}\n`;
}

/** Derive the file name from the record: UTC date, archetype, model, and the
 * millisecond timestamp — one record per artifact, no collisions. */
export function fileNameOf(record) {
  if (typeof record.fileName === 'string' && record.fileName !== '') return record.fileName;
  const stamp = typeof record.timestamp === 'number' ? record.timestamp : 0;
  const date = new Date(stamp).toISOString().slice(0, 10);
  const archetype = typeof record.archetype === 'string' ? record.archetype : 'artifact';
  const model = typeof record.model === 'string' ? record.model : 'unknown';
  return `${date}-${archetype}-${model}-${stamp}.json`;
}

/** Parse record bytes back to the stored fields; refuse what cannot round-trip. */
export function parseRecord(bytes) {
  try {
    const parsed = JSON.parse(bytes);
    if (typeof parsed !== 'object' || parsed === null) return { refusal: 'loop_unreadable' };
    return { ok: parsed };
  } catch {
    return { refusal: 'loop_unreadable' };
  }
}

/** Validate a generation record; the named refusals are returned, never thrown. */
function validateGeneration(record) {
  if (typeof record.briefId !== 'string' || record.briefId === '') return { refusal: 'loop_unreadable' };
  if (typeof record.model !== 'string' || typeof record.archetype !== 'string') return { refusal: 'loop_unreadable' };
  if (record.gateResult !== 'pass' && record.gateResult !== 'fail') return { refusal: 'loop_unreadable' };
  if (!Array.isArray(record.refusals)) return { refusal: 'loop_unreadable' };
  for (const refusal of record.refusals) {
    if (typeof refusal !== 'object' || refusal === null || typeof refusal.rule !== 'string' || typeof refusal.path !== 'string') {
      return { refusal: 'loop_unreadable' };
    }
  }
  if (record.userVerdict !== undefined && !VERDICTS.includes(record.userVerdict)) {
    return { refusal: 'loop_unreadable' };
  }
  if (typeof record.timestamp !== 'number' || !Number.isInteger(record.timestamp)) return { refusal: 'loop_unreadable' };
  return null;
}

/** Append one generation record: one file, idempotent for identical bytes. */
export function journalGeneration(dir, input) {
  if (typeof input !== 'object' || input === null || input.kind !== 'generation') {
    return { refusal: 'loop_unknown_kind', bytesAppended: 0 };
  }
  const record = { ...input, userVerdict: input.userVerdict ?? 'pending' };
  const invalid = validateGeneration(record);
  if (invalid !== null) return { refusal: 'loop_unknown_kind', bytesAppended: 0 };
  const path = join(dir, fileNameOf(record));
  const bytes = serialize(record);
  if (existsSync(path) && readFileSync(path, 'utf8') === bytes) {
    return { ok: { path } };
  }
  writeFileSync(path, bytes, 'utf8');
  return { ok: { path } };
}

/** Append one reveal record; a reveal naming no mechanism refuses with zero bytes. */
export function journalReveal(dir, input) {
  if (typeof input !== 'object' || input === null) return { refusal: 'loop_unmechanized', bytesAppended: 0 };
  if (input.kind !== 'reveal') return { refusal: 'loop_unknown_kind', bytesAppended: 0 };
  if (typeof input.claim !== 'string' || input.claim === '') return { refusal: 'loop_unmechanized', bytesAppended: 0 };
  if (!MECHANISMS.includes(input.mechanism)) return { refusal: 'loop_unmechanized', bytesAppended: 0 };
  const path = join(dir, fileNameOf(input));
  const bytes = serialize(input);
  if (existsSync(path) && readFileSync(path, 'utf8') === bytes) {
    return { ok: { path } };
  }
  writeFileSync(path, bytes, 'utf8');
  return { ok: { path } };
}

/** Fold the corpus: every readable record and every unreadable file, named. */
export function readCorpus(dir) {
  const records = [];
  const unreadable = [];
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    const path = join(dir, name);
    const parsed = parseRecord(readFileSync(path, 'utf8'));
    if ('refusal' in parsed) {
      unreadable.push({ path, refusal: 'loop_unreadable' });
    } else {
      records.push(parsed.ok);
    }
  }
  records.sort((a, b) => {
    const ta = typeof a.timestamp === 'number' ? a.timestamp : 0;
    const tb = typeof b.timestamp === 'number' ? b.timestamp : 0;
    return ta - tb;
  });
  return { records, unreadable };
}

/** Count the corpus per kind, per mechanism, and per verdict (spec: readable
 * and countable). Unknown kinds and unreadable files are refused by name. */
export function foldCorpus(dir) {
  const { records, unreadable } = readCorpus(dir);
  const perKind = {};
  const perMechanism = {};
  const perVerdict = {};
  for (const record of records) {
    const kind = record.kind;
    perKind[kind] = (perKind[kind] ?? 0) + 1;
    if (kind === 'reveal' && typeof record.mechanism === 'string') {
      perMechanism[record.mechanism] = (perMechanism[record.mechanism] ?? 0) + 1;
    }
    if (typeof record.userVerdict === 'string') {
      perVerdict[record.userVerdict] = (perVerdict[record.userVerdict] ?? 0) + 1;
    }
  }
  const fold = {
    total: records.length,
    perKind,
    perMechanism,
    perVerdict,
    unreadable: unreadable.map((u) => u.path),
    refusals: unreadable.map((u) => u.refusal),
  };
  if (unreadable.length > 0) {
    return { refusal: 'loop_unreadable', fold };
  }
  return { ok: fold };
}
