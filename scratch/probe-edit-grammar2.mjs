//! Probe 2: the layers lane shapes — reorder pair without live motions,
//! childful delete, and the clock gesture scrub.

import { initWasm, LogEngine, HistoryEngine, validateOpAgainstState, foldEvents, coalesceEvents } from '../ts/canvas/binding.ts';
import { journalOp } from '../ts/journal.ts';

await initWasm();

const base = {
  'box-1': { x: 10, y: 10, w: 100, h: 60 },
  'box-2': { x: 200, y: 200, w: 50, h: 50 },
  'box-3': { x: 300, y: 300, w: 80, h: 80 },
  'expr/clock': { kind: 3, value: 100 },
};

function probe(label, state, op) {
  const refusal = validateOpAgainstState(state, op);
  console.log(`PROBE ${label}: ${refusal === null ? 'ACCEPTED' : `REFUSED ${refusal.rule} @ ${refusal.path}`}`);
}

probe('(c3) reorder pair, no live motion', base, {
  id: '', name: 'edit:reorder', from: 0, to: 0,
  fwd: { 'box-1': { x: null, y: null, w: null, h: null }, 'box-4': { x: 10, y: 10, w: 100, h: 60 } },
  inv: { 'box-1': { x: 10, y: 10, w: 100, h: 60 }, 'box-4': { x: null, y: null, w: null, h: null } },
});

// childful delete: box-1 has child box-1/0
const withChild = { ...base, 'box-1/0': { x: 5, y: 5, w: 20, h: 20 } };
probe('(c4) delete a parent with a child', withChild, {
  id: '', name: 'edit:delete', from: 0, to: 0,
  fwd: { 'box-1': { x: null, y: null, w: null, h: null } },
  inv: { 'box-1': { x: 10, y: 10, w: 100, h: 60 } },
});

// scrub: one clock set gesture via journalOp
const log = new LogEngine();
journalOp(log, 'human', {
  id: '', name: 'edit:scrub', from: 0, to: 0,
  fwd: { 'expr/clock': { value: 320 } },
  inv: { 'expr/clock': { value: 100 } },
});
console.log('PROBE (d) scrub folded:', JSON.stringify(foldEvents(log.events())));
console.log('PROBE (d) scrub coalesced:', JSON.stringify(coalesceEvents(log.events()).map((o) => o.name)));
log.free();

// empty-ish: does a set on a nonexistent node accept? (edit-inspector "structured row" question)
probe('(e) set on a node that does not exist', base, {
  id: '', name: 'edit:set', from: 0, to: 0,
  fwd: { 'box-9': { x: 5 } },
  inv: { 'box-9': { x: null } },
});
