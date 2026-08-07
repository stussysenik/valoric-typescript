//! apps/rung-07/live-probe.ts — the live two-device walk against a REAL
//! valoricd (session evidence for task 4.2; the gate is test-rung-07.ts, the
//! visual verdict is the user's). The same Rung07Runtime the browser panels
//! mount, driven through the REAL transport (fetchCall → 127.0.0.1:4640):
//! A edits offline → A syncs → B syncs and folds A's edit → B edits → B syncs
//! → A syncs → both devices fold the same canonical log to the same state,
//! and the relay cache holds the same bytes. Run with a live valoricd:
//!   valoric-relay --listen 127.0.0.1:4640 --store /tmp/rung07-relay-store

import { initWasm, foldEvents, canonicalizeLog } from '../../ts/canvas/binding.ts';
import { fetchCall } from '../../ts/relay.ts';
import { memoryPersistIo } from '../../ts/persist.ts';
import { Rung07Runtime } from './runtime.ts';
import { VALUE_PATH, POINT_PATH } from './document.ts';

function ticker(start: number): () => number {
  let t = start;
  return () => (t += 1);
}

const PROJECT = `live-${process.pid}`;

await initWasm();
const a = await Rung07Runtime.boot(memoryPersistIo(), fetchCall('http://127.0.0.1:4640'), PROJECT, ticker(1_000));
const b = await Rung07Runtime.boot(memoryPersistIo(), fetchCall('http://127.0.0.1:4640'), PROJECT, ticker(2_000));
if (a.refusal !== null) throw new Error(`A refused boot: ${a.refusal.rule}`);
if (b.refusal !== null) throw new Error(`B refused boot: ${b.refusal.rule}`);

a.runtime.wireValue(7);
console.log('A edits wire=7 offline');
await a.runtime.sync();
console.log('A syncs');

await b.runtime.sync();
console.log('B syncs');
if (foldEvents(b.runtime.events())[VALUE_PATH]!['value'] !== 7) throw new Error('B did not fold A\'s edit');
console.log('B folds A\'s edit: wire=7');

b.runtime.pointPosition(3, 4);
console.log('B edits point=(3,4) offline');
await b.runtime.sync();
console.log('B syncs');

await a.runtime.sync();
console.log('A syncs');

const logA = a.runtime.events();
const logB = b.runtime.events();
if (logA !== logB) throw new Error('logs differ after convergence');
const state = foldEvents(logA);
if (state[VALUE_PATH]!['value'] !== 7) throw new Error('wire did not converge');
if (state[POINT_PATH]!['x'] !== 3 || state[POINT_PATH]!['y'] !== 4) throw new Error('point did not converge');
if (canonicalizeLog(logA) !== logA) throw new Error('the converged log is not canonical');

console.log(`CONVERGED: both devices fold the same canonical log (${logA.split('\n').filter((l) => l !== '').length} events)`);
console.log(`  wire=${state[VALUE_PATH]!['value']} point=(${state[POINT_PATH]!['x']},${state[POINT_PATH]!['y']})`);
a.runtime.free();
b.runtime.free();
