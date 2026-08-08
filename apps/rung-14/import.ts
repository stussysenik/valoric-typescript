//! apps/rung-14/import.ts — the venue-14 import lane (openspec/changes/
//! venues, specs/cad/spec.md §1). STEP/DWG bytes in, document events out:
//! each parser is a PURE function of its byte stream — identical bytes,
//! identical writes, twice — producing ordered document writes the runtime
//! journals as ONE gesture (`w:"import"`). Nothing is dropped and nothing is
//! guessed: a construct with no document node refuses
//! `venue14_unmappable_construct` by name with zero bytes, and the import
//! never journals a partial stream. The two envelopes speak the SAME
//! vocabulary — one document model, two readers (the "no second document
//! model" law).

import type { Refusal } from '../../ts/canvas/binding.ts';
import type { ImportWrite } from './document.ts';
import { EDGE_NS, POINT_NS } from './document.ts';

/** The import outcome: the ordered writes, or a named refusal. */
export type ImportResult =
  | { readonly ok: true; readonly writes: readonly ImportWrite[] }
  | { readonly ok: false; readonly refusal: Refusal };

function intOf(raw: string): number | null {
  if (!/^-?\d+$/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || String(value) !== raw) return null;
  return value;
}

/** One STEP entity line: `#<id>=<TYPE>(<args>);`. Returns the id, the type,
 * and its raw arguments, or null when the line is not an entity. Trailing
 * bytes after the closing paren (other than the statement terminator) are
 * not an entity either — the import never drops a byte. */
function parseStepEntity(line: string): { id: number; type: string; args: string } | null {
  const eq = line.indexOf('=');
  if (eq <= 1 || line[0] !== '#' || !/^#\d+$/.test(line.slice(0, eq))) return null;
  const paren = line.indexOf('(');
  const end = line.lastIndexOf(')');
  if (paren < 0 || end < paren) return null;
  const rest = line.slice(end + 1).trim();
  if (rest !== '' && rest !== ';') return null;
  const id = intOf(line.slice(1, eq));
  if (id === null) return null;
  return { id, type: line.slice(eq + 1, paren), args: line.slice(paren + 1, end) };
}

/** Resolve `#<n>` references: the numeric id the argument names, or null. */
function stepRef(raw: string): number | null {
  if (!raw.startsWith('#')) return null;
  return intOf(raw.slice(1));
}

/** The STEP reader (ISO-10303-21 subset): header lines, entity lines, and
 * the extended type set — POINT(x,y[,z]) -> point node, LINE(#a,#b) -> edge,
 * EQUALS(#a,#b)/PROPORTION(#a,share)/LIMITS(#a,min,max) -> matrix fields on
 * the target point (the rung-09 matrices extended, documented decision).
 * Any other construct refuses `venue14_unmappable_construct`. */
export function parseStep(bytes: string): ImportResult {
  const writes: ImportWrite[] = [];
  const points: Record<number, string> = {};
  const seen: Set<number> = new Set();
  const append = (path: string, fields: Record<string, number>): void => {
    writes.push({ path, fields });
  };
  for (const rawLine of bytes.split('\n')) {
    const line = rawLine.trim();
    if (line.length === 0 || line === 'ISO-10303-21;' || line === 'DATA;' || line === 'ENDSEC;' || line === 'END-ISO-10303-21;') {
      continue;
    }
    const entity = parseStepEntity(line);
    if (entity === null) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
    const id = entity.id;
    if (seen.has(id)) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
    seen.add(id);
    if (entity.type === 'POINT') {
      const args = entity.args.split(',').map((a) => a.trim());
      if (args.length < 2 || args.length > 3) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=POINT` } };
      const x = intOf(args[0] ?? '');
      const y = intOf(args[1] ?? '');
      if (x === null || y === null) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=POINT` } };
      const fields: Record<string, number> = { tag: id, x, y };
      const z = intOf(args[2] ?? '');
      if (args[2] !== undefined) {
        if (z === null) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=POINT` } };
        fields['z'] = z;
      }
      points[id] = `${POINT_NS}/${id}`;
      append(points[id]!, fields);
      continue;
    }
    if (entity.type === 'LINE') {
      const args = entity.args.split(',').map((a) => a.trim());
      if (args.length !== 2) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=LINE` } };
      const a = stepRef(args[0] ?? '');
      const b = stepRef(args[1] ?? '');
      if (a === null || b === null) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=LINE` } };
      append(`${EDGE_NS}/${id}`, { tag: id, from: a, to: b });
      continue;
    }
    if (entity.type === 'EQUALS') {
      const args = entity.args.split(',').map((a) => a.trim());
      if (args.length !== 2) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=EQUALS` } };
      const a = stepRef(args[0] ?? '');
      const b = stepRef(args[1] ?? '');
      if (a === null || b === null || points[a] === undefined || points[b] === undefined) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=EQUALS` } };
      }
      append(points[a]!, { eq: b });
      continue;
    }
    if (entity.type === 'PROPORTION') {
      const args = entity.args.split(',').map((a) => a.trim());
      if (args.length !== 2) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=PROPORTION` } };
      const a = stepRef(args[0] ?? '');
      const share = intOf(args[1] ?? '');
      if (a === null || share === null || points[a] === undefined) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=PROPORTION` } };
      }
      append(points[a]!, { prop: share });
      continue;
    }
    if (entity.type === 'LIMITS') {
      const args = entity.args.split(',').map((a) => a.trim());
      if (args.length !== 3) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=LIMITS` } };
      const a = stepRef(args[0] ?? '');
      const min = intOf(args[1] ?? '');
      const max = intOf(args[2] ?? '');
      if (a === null || min === null || max === null || points[a] === undefined) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=LIMITS` } };
      }
      append(points[a]!, { min, max });
      continue;
    }
    return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: `#${id}=${entity.type}` } };
  }
  return { ok: true, writes };
}

/** The DWG reader (the frozen first-rung subset — the same vocabulary in the
 * DWG envelope: `POINT <id> x y [z]`, `LINE <id> <a> <b>`, `EQUALS <a> <b>`,
 * `PROPORTION <a> <share>`, `LIMITS <a> <min> <max>`). A record type with no
 * document node refuses `venue14_unmappable_construct`; a real DWG corpus
 * stays NOT PROVEN. */
export function parseDwg(bytes: string): ImportResult {
  const writes: ImportWrite[] = [];
  const points: Record<number, string> = {};
  const seen: Set<number> = new Set();
  const append = (path: string, fields: Record<string, number>): void => {
    writes.push({ path, fields });
  };
  for (const rawLine of bytes.split('\n')) {
    const line = rawLine.trim();
    if (line.length === 0) continue;
    const parts = line.split(/\s+/);
    const type = parts[0];
    const nums = parts.slice(1).map((p) => intOf(p));
    if (type === 'POINT') {
      if (nums.length < 3 || nums.length > 4) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      const id = nums[0];
      const x = nums[1];
      const y = nums[2];
      if (id === null || x === null || y === null || seen.has(id)) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      seen.add(id);
      const fields: Record<string, number> = { tag: id, x, y };
      const z = nums[3];
      if (nums[3] !== undefined) {
        if (z === null) return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
        fields['z'] = z;
      }
      points[id] = `${POINT_NS}/${id}`;
      append(points[id]!, fields);
      continue;
    }
    if (type === 'LINE') {
      if (nums.length !== 3) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      const id = nums[0];
      const a = nums[1];
      const b = nums[2];
      if (id === null || a === null || b === null || seen.has(id)) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      seen.add(id);
      append(`${EDGE_NS}/${id}`, { tag: id, from: a, to: b });
      continue;
    }
    if (type === 'EQUALS') {
      if (nums.length !== 2) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      const a = nums[0];
      const b = nums[1];
      if (a === null || b === null || points[a] === undefined || points[b] === undefined) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      append(points[a]!, { eq: b });
      continue;
    }
    if (type === 'PROPORTION') {
      if (nums.length !== 2) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      const a = nums[0];
      const share = nums[1];
      if (a === null || share === null || points[a] === undefined) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      append(points[a]!, { prop: share });
      continue;
    }
    if (type === 'LIMITS') {
      if (nums.length !== 3) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      const a = nums[0];
      const min = nums[1];
      const max = nums[2];
      if (a === null || min === null || max === null || points[a] === undefined) {
        return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
      }
      append(points[a]!, { min, max });
      continue;
    }
    return { ok: false, refusal: { rule: 'venue14_unmappable_construct', path: line.slice(0, 40) } };
  }
  return { ok: true, writes };
}
