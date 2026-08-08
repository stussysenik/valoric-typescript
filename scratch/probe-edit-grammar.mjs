//! Probe: what does the wasm grammar gate accept for the edit wave's op
//! shapes? Three questions, answered with the gate's own bytes:
//! (a) a motion node carrying keyframe fields {t_key, value};
//! (b) a clock node carrying a speed field;
//! (c) one op whose fwd removes a path and sets another (reorder pair).

import { initWasm, LogEngine, HistoryEngine, validateOpAgainstState, foldEvents, coalesceEvents } from '../ts/canvas/binding.ts';
import { journalOp } from '../ts/journal.ts';

await initWasm();

function probe(label, state, op) {
  const refusal = validateOpAgainstState(state, op);
  console.log(`PROBE ${label}: ${refusal === null ? 'ACCEPTED' : `REFUSED ${refusal.rule} @ ${refusal.path}`}`);
}

const base = {
  'box-1': { x: 10, y: 10, w: 100, h: 60 },
  'box-2': { x: 200, y: 200, w: 50, h: 50 },
  'motion:box-1.x': { active: 1, start: 0, end: 1000, duration: 500, at: 0, curve: 3 },
  'expr/clock': { kind: 3, value: 100 },
};

// (a) keyframe on an existing live motion track
probe('(a) keyframe fields on a live motion node', base, {
  id: '', name: 'edit:keyframe', from: 0, to: 0,
  fwd: { 'motion:box-1.x': { t_key: 250, value: 90 } },
  inv: { 'motion:box-1.x': { t_key: null, value: null } },
});

// (a2) keyframe with at adjusted to the keyframe time
probe('(a2) keyframe via at field only', base, {
  id: '', name: 'edit:keyframe', from: 0, to: 0,
  fwd: { 'motion:box-1.x': { at: 250, value: 90 } },
  inv: { 'motion:box-1.x': { at: 0, value: null } },
});

// (b) speed on the clock node
probe('(b) speed field on the clock node', base, {
  id: '', name: 'edit:speed', from: 0, to: 0,
  fwd: { 'expr/clock': { speed: 2000 } },
  inv: { 'expr/clock': { speed: null } },
});

// (c) reorder pair: remove box-1, set box-3 with the same fields (one op)
probe('(c) reorder pair in one op', base, {
  id: '', name: 'edit:reorder', from: 0, to: 0,
  fwd: { 'box-1': { x: null, y: null, w: null, h: null }, 'box-3': { x: 10, y: 10, w: 100, h: 60 } },
  inv: { 'box-1': { x: 10, y: 10, w: 100, h: 60 }, 'box-3': { x: null, y: null, w: null, h: null } },
});

// (c2) does the fold accept the same state with a reordered node?
const log = new LogEngine();
journalOp(log, 'human', {
  id: '', name: 'edit:reorder', from: 0, to: 0,
  fwd: { 'box-1': { x: null, y: null, w: null, h: null }, 'box-3': { x: 10, y: 10, w: 100, h: 60 } },
  inv: { 'box-1': { x: 10, y: 10, w: 100, h: 60 }, 'box-3': { x: null, y: null, w: null, h: null } },
});
const folded = foldEvents(log.events());
console.log('PROBE (c2) fold after reorder:', JSON.stringify(folded));
console.log('PROBE (c2) coalesced:', JSON.stringify(coalesceEvents(log.events()).map((o) => o.name)));
log.free();
