//! Probe: does the army's edit-layers delete of a WIRED box stay byte-neutral?
//! The lane appends raw events and settles through the seam; the DAG's commit
//! validates. If the gate runs AFTER the append, a refused write leaves bytes
//! in the log — the house's zero-byte law. Read-only probe, army's bytes.
import { initWasm, LogEngine, HistoryEngine, foldEvents, coalesceEvents } from '../ts/canvas/binding.ts';
import { rowPaths, deleteRow } from '../ts/workspace/edit-layers.ts';
import { settleLastOperation } from '../ts/settle.ts';

await initWasm();

function wiredDoc(): string {
  const engine = new LogEngine();
  engine.append(1, 'human', 'mark_open', 'root', {});
  engine.append(1, 'human', 'set', 'box-0', { tag: 0, x: 0, y: 0, w: 100, h: 40, click: 0 });
  engine.append(1, 'human', 'set', 'box-1', { tag: 0, x: 0, y: 48, w: 100, h: 40, value: 0 });
  engine.append(1, 'human', 'set', 'wire:box-0.click->box-1.value', { active: 1 });
  engine.append(1, 'human', 'mark_close', 'root', {});
  const log = engine.events();
  engine.free();
  return log;
}

const doc = wiredDoc();
const log = new LogEngine();
for (const line of doc.trim().split('\n')) {
  const e = JSON.parse(line);
  log.append(e.t, e.w, e.kind, e.payload.path, e.payload.fields);
}
const hist = new HistoryEngine();
settleLastOperation(log, hist);
const state = hist.state();
console.log('rows:', rowPaths(state).join(', '));
console.log('log events before delete:', log.len());

const seam = {
  append: (kind: string, path: string, fields: Readonly<Record<string, number>>): void => {
    log.append(9, 'human', kind as 'mark_open' | 'set' | 'remove' | 'mark_close', path, fields);
  },
  settle: (path: string): void => {
    try {
      settleLastOperation(log, hist);
    } catch (err) {
      console.log('settle threw:', err instanceof Error ? err.name + ': ' + err.message : String(err));
      console.log('refusal bytes in the log after the refused delete:', log.len(), 'events');
      const folded = foldEvents(log.events());
      console.log('folded state after refused delete:', JSON.stringify(folded).slice(0, 160));
    }
  },
};

const refusal = deleteRow(state, seam, 'box-0');
console.log('deleteRow returned:', refusal === null ? 'null (claimed success)' : `refusal: ${refusal}`);

// Reorder of a wired box: same seam shape (remove + add + settle).
import { reorderRow } from '../ts/workspace/edit-layers.ts';
const log2 = new LogEngine();
for (const line of doc.trim().split('\n')) {
  const e = JSON.parse(line);
  log2.append(e.t, e.w, e.kind, e.payload.path, e.payload.fields);
}
const hist2 = new HistoryEngine();
settleLastOperation(log2, hist2);
const state2 = hist2.state();
console.log('--- reorder probe ---');
console.log('log events before reorder:', log2.len());
const seam2 = {
  append: (kind: string, path: string, fields: Readonly<Record<string, number>>): void => {
    log2.append(9, 'human', kind as 'mark_open' | 'set' | 'remove' | 'mark_close', path, fields);
  },
  settle: (path: string): void => {
    try {
      settleLastOperation(log2, hist2);
    } catch (err) {
      console.log('settle threw:', err instanceof Error ? err.name + ': ' + err.message : String(err));
      console.log('log events after refused reorder:', log2.len());
    }
  },
};
const rr = reorderRow(state2, seam2, 0, 1);
console.log('reorderRow returned:', rr === null ? 'null (claimed success)' : `refusal: ${rr}`);
console.log('folded after refused reorder:', JSON.stringify(foldEvents(log2.events())).slice(0, 160));
hist2.free();
log2.free();
hist.free();
log.free();
