//! scratch/probe-text-lww-resolution.mjs — FINDING 5 decision evidence (sweep-13c).
//!
//! The spec (openspec/changes/text/specs/text/spec.md) requires: two devices
//! editing the same headline SHALL converge so "the surviving text is the LWW
//! winner ... never silently dropped". The folded state cannot rank the two
//! texts (the fold is t-blind by design), and the emitters fall back to
//! sorted-key order — probe-text-lww.mjs proves the page renders the
//! lexicographic winner, not the t-winner.
//!
//! This prototype proves option (a): a fold-time per-anchor resolution — a
//! `content:` set replaces the anchor's prior content node — makes the LATER
//! writer win, because the merge sorts the log by (t, w, kind, payload) and
//! the fold applies in order. The losing write stays in the log (the spec's
//! "never silently dropped"). No tree changes; the prototype re-implements
//! the resolution on top of the repo's own merge + fold + emit.

import { initWasm, foldEvents } from '../ts/canvas/binding.ts';
import { mergeEvents } from '../ts/index.ts';
import { emitReactFiles } from '../ts/adapters/react/emit.ts';

/** Fold a merged log with per-anchor content resolution. The merged log is
 *  t-sorted, so replaying it in order makes the LATER writer win per anchor. */
function foldResolved(mergedLog) {
  const state = foldEvents(mergedLog);
  const resolved = {};
  for (const [path, fields] of Object.entries(state)) {
    if (!path.startsWith('content:')) resolved[path] = fields;
  }
  const holder = new Map();
  for (const line of mergedLog.trimEnd().split('\n')) {
    const e = JSON.parse(line);
    const p = e.payload?.path;
    if (typeof p !== 'string' || !p.startsWith('content:')) continue;
    const anchor = p.slice(8, p.lastIndexOf('/'));
    if (e.kind === 'set') {
      const prev = holder.get(anchor);
      if (prev !== undefined && prev !== p) delete resolved[prev];
      resolved[p] = e.payload.fields;
      holder.set(anchor, p);
    } else if (e.kind === 'remove' && holder.get(anchor) === p) {
      delete resolved[p];
      holder.delete(anchor);
    }
  }
  return resolved;
}

const genesis =
  '{"seq":1,"t":1,"w":"human","kind":"set","payload":{"path":"root","fields":{"tag":0}}}\n' +
  '{"seq":2,"t":2,"w":"human","kind":"set","payload":{"path":"root/0","fields":{"tag":0}}}\n' +
  '{"seq":3,"t":3,"w":"human","kind":"set","payload":{"path":"content:root/0/Old","fields":{"active":1}}}\n';
const a = genesis +
  '{"seq":4,"t":100,"w":"human","kind":"remove","payload":{"path":"content:root/0/Old","fields":{"active":null}}}\n' +
  '{"seq":5,"t":101,"w":"human","kind":"set","payload":{"path":"content:root/0/Apple","fields":{"active":1}}}\n';
const b = genesis +
  '{"seq":4,"t":50,"w":"human","kind":"remove","payload":{"path":"content:root/0/Old","fields":{"active":null}}}\n' +
  '{"seq":5,"t":51,"w":"human","kind":"set","payload":{"path":"content:root/0/World","fields":{"active":1}}}\n';

await initWasm();
const merged = mergeEvents(a, b);
const plain = foldEvents(merged);
const resolved = foldResolved(merged);

const plainTexts = Object.keys(plain).filter((k) => k.startsWith('content:'));
const resolvedTexts = Object.keys(resolved).filter((k) => k.startsWith('content:'));

const files = emitReactFiles(resolved, 'root');
const body = files.find((f) => f.path === 'root/0.jsx').body;
const rendered = body.match(/\{"[^"]*"\}/)?.[0] ?? '(none)';

console.log('merged log event order (first 6 lines):');
for (const line of merged.split('\n').slice(0, 6)) console.log('  ' + line.slice(0, 110));
console.log('plain fold content nodes:', plainTexts);
console.log('resolved fold content nodes:', resolvedTexts);
console.log('resolved emit renders:', rendered);
console.log('LWW winner is "Apple" (t=101, device A later than B t=51):', rendered === '{"Apple"}');
console.log('loser stays in the log:', merged.includes('World'));

// --- Residual probe: undo of A's edit after the merge ---
// Replay: genesis + B(remove Old, set World@51) + A(remove Old, set Apple@101)
// + A-undo (remove Apple, set Old). With resolution, what survives?
const undoTail =
  '{"seq":6,"t":200,"w":"human","kind":"remove","payload":{"path":"content:root/0/Apple","fields":{"active":null}}}\n' +
  '{"seq":7,"t":201,"w":"human","kind":"set","payload":{"path":"content:root/0/Old","fields":{"active":1}}}\n';
const replay = merged + undoTail;
const afterUndo = foldResolved(replay);
const keys = Object.keys(afterUndo).filter((k) => k.startsWith('content:'));
console.log('after merge + undo of A:', keys);
// Same-path control: two devices set X=3@51 and X=2@101; undo of A (remove X=2).
const setLog =
  '{"seq":1,"t":1,"w":"human","kind":"set","payload":{"path":"root","fields":{"tag":0}}}\n' +
  '{"seq":2,"t":51,"w":"human","kind":"set","payload":{"path":"root/0","fields":{"tag":0,"x":3}}}\n' +
  '{"seq":3,"t":101,"w":"human","kind":"set","payload":{"path":"root/0","fields":{"tag":0,"x":2}}}\n' +
  '{"seq":4,"t":200,"w":"human","kind":"set","payload":{"path":"root/0","fields":{"tag":0,"x":3}}}\n';
const setState = foldEvents(setLog);
console.log('same-path control after undo of A (replay of B@51):', setState['root/0']['x'], '(B write surfaces)');
