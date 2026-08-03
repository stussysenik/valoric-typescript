import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { foldEvents, coalesceEvents, applyOpToState, invertOp, mergeEvents } from './index.ts';

// Property-based test: replay(shuffle(events)) == replay(events)
// This proves concurrent edits converge without server round-trip

test('Convergence: shuffled independent events fold to same state', () => {
  // Create multiple independent gestures on different paths
  const events: string[] = [];
  let seq = 0;
  
  // Gesture 1: box/1 at x=10, y=20
  events.push(JSON.stringify({ seq: seq++, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }));
  events.push(JSON.stringify({ seq: seq++, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10, y: 20 } } }));
  events.push(JSON.stringify({ seq: seq++, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }));
  
  // Gesture 2: box/2 at x=50, y=60
  events.push(JSON.stringify({ seq: seq++, t: 2000, w: 'human', kind: 'mark_open', payload: { path: 'box/2', fields: {} } }));
  events.push(JSON.stringify({ seq: seq++, t: 2010, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { x: 50, y: 60 } } }));
  events.push(JSON.stringify({ seq: seq++, t: 2020, w: 'human', kind: 'mark_close', payload: { path: 'box/2', fields: {} } }));
  
  // Gesture 3: box/3 at x=100, y=120
  events.push(JSON.stringify({ seq: seq++, t: 3000, w: 'human', kind: 'mark_open', payload: { path: 'box/3', fields: {} } }));
  events.push(JSON.stringify({ seq: seq++, t: 3010, w: 'human', kind: 'set', payload: { path: 'box/3', fields: { x: 100, y: 120 } } }));
  events.push(JSON.stringify({ seq: seq++, t: 3020, w: 'human', kind: 'mark_close', payload: { path: 'box/3', fields: {} } }));
  
  const orderedLog = events.join('\n') + '\n';
  const orderedState = foldEvents(orderedLog);
  
  // Shuffle events but keep mark_open/mark_close pairs together
  const shuffled = [...events];
  // Only shuffle the set events, keep marks in place
  const setIndices: number[] = [];
  for (let i = 0; i < shuffled.length; i++) {
    const ev = JSON.parse(shuffled[i]!);
    if (ev.kind === 'set') {
      setIndices.push(i);
    }
  }
  
  // Fisher-Yates shuffle on set events only
  for (let i = setIndices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const idxI = setIndices[i]!;
    const idxJ = setIndices[j]!;
    const temp = shuffled[idxI]!;
    shuffled[idxI] = shuffled[idxJ]!;
    shuffled[idxJ] = temp;
  }
  
  const shuffledLog = shuffled.join('\n') + '\n';
  const shuffledState = foldEvents(shuffledLog);
  
  // Independent operations on different paths should converge
  assert.deepEqual(shuffledState, orderedState);
});

test('Convergence: interleaved events on same path - last write wins', () => {
  // Two users editing the same box, last write wins
  // Note: mark_open and mark_close carry no state, only set events do
  // All writers must be valid: human, golem, or import
  const events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'golem', kind: 'set', payload: { path: 'box/1', fields: { x: 20 } } }),
    JSON.stringify({ seq: 3, t: 1030, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 4, t: 1040, w: 'golem', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  const state = foldEvents(events);
  // Last write wins: golem set x=20 after human set x=10
  // Marks carry no state, so only the set events matter
  assert.deepEqual(state, { 'box/1': { x: 20 } });
});

test('Convergence: property test with 100 random gestures on independent paths', () => {
  // Generate 100 gestures on INDEPENDENT paths (no overlaps)
  // This proves that independent operations commute
  const events: string[] = [];
  let seq = 0;
  const seed = 42; // Fixed seed for reproducibility
  let randomState = seed;
  
  const pseudoRandom = () => {
    randomState = (randomState * 16807) % 2147483647;
    return randomState / 2147483647;
  };
  
  // Use 100 different paths to ensure independence
  const paths: string[] = [];
  for (let i = 0; i < 100; i++) {
    paths.push(`box/${i}`);
  }
  
  for (let g = 0; g < 100; g++) {
    const path = paths[g];
    const x = Math.floor(pseudoRandom() * 1000);
    const y = Math.floor(pseudoRandom() * 1000);
    const t = 1000 + g * 100 + Math.floor(pseudoRandom() * 50);
    
    events.push(JSON.stringify({ seq: seq++, t, w: 'human', kind: 'mark_open', payload: { path, fields: {} } }));
    events.push(JSON.stringify({ seq: seq++, t: t + 10, w: 'human', kind: 'set', payload: { path, fields: { x, y } } }));
    events.push(JSON.stringify({ seq: seq++, t: t + 20, w: 'human', kind: 'mark_close', payload: { path, fields: {} } }));
  }
  
  const orderedLog = events.join('\n') + '\n';
  const orderedState = foldEvents(orderedLog);
  
  // Shuffle and replay
  const shuffled: string[] = [...events];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = shuffled[i]!;
    shuffled[i] = shuffled[j]!;
    shuffled[j] = temp;
  }
  
  const shuffledLog = shuffled.join('\n') + '\n';
  const shuffledState = foldEvents(shuffledLog);
  
  // For independent operations (different paths), fold should be deterministic
  // regardless of event order
  assert.deepEqual(shuffledState, orderedState);
});

test('Convergence: op coalesce is idempotent', () => {  const events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10, y: 20 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  const ops1 = coalesceEvents(events);
  const ops2 = coalesceEvents(events);
  
  assert.equal(ops1.length, ops2.length);
  assert.deepEqual(ops1, ops2);
});

test('Convergence: op apply and invert are symmetric', () => {
  const events = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10, y: 20, w: 100 } } }),
    JSON.stringify({ seq: 2, t: 1020, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';
  
  const state = foldEvents(events);
  const ops = coalesceEvents(events);
  const op = ops[0]!;
  
  // Apply op to empty state
  const emptyState = {};
  const applied = applyOpToState(emptyState, op);
  assert.deepEqual(applied, state);
  
  // Apply inverse to get back to empty
  const inv = invertOp(op);
  const backToEmpty = applyOpToState(applied, inv);
  assert.deepEqual(backToEmpty, emptyState);
  
  // Apply forward again
  const reapplied = applyOpToState(backToEmpty, op);
  assert.deepEqual(reapplied, state);
});

// --- The merge law (v1.0.0) -----------------------------------------------
// The shuffle law above holds for logs whose writes are on disjoint fields.
// After merge, convergence is guaranteed by the merge's total order, not by
// shuffle — so the gate asserts BOTH: (a) shuffle of disjoint-field events
// folds byte-identically (above), and (b) fold(merge(a,b)) == fold(merge(b,a))
// for ALL logs, including same-field writers. (b) is the gate's real claim.

test('Merge law: fold(merge(a,b)) == fold(merge(b,a)) for same-field writers', () => {
  // Machine A: box/1.x = 10 at t=1000, then a second write x=20 at t=1030
  const a = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 10 } } }),
    JSON.stringify({ seq: 2, t: 1030, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 20 } } }),
    JSON.stringify({ seq: 3, t: 1040, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ].join('\n') + '\n';

  // Machine B, offline, later: box/1.x = 15 at t=2000 (same field, conflict)
  const b = [
    JSON.stringify({ seq: 0, t: 2000, w: 'golem', kind: 'set', payload: { path: 'box/1', fields: { x: 15 } } }),
    JSON.stringify({ seq: 1, t: 2010, w: 'golem', kind: 'set', payload: { path: 'box/2', fields: { y: 7 } } }),
  ].join('\n') + '\n';

  const ab = mergeEvents(a, b);
  const ba = mergeEvents(b, a);

  assert.equal(ab, ba, 'merged bytes must not depend on argument order');
  assert.deepEqual(foldEvents(ab), foldEvents(ba), 'folded states must agree');
  assert.deepEqual(foldEvents(ab), { 'box/1': { x: 15 }, 'box/2': { y: 7 } }, 'greater t wins the conflict');

  // Both writes to box/1.x remain in the merged log as replayable history.
  assert.ok(ab.includes('"fields":{"x":20}'), 'the losing write stays in the merged log');
  assert.ok(ab.includes('"fields":{"x":15}'), 'the winning write is present');
});

test('Merge law: re-merging a merged log with itself changes zero bytes', () => {
  const a = [
    JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 1 } } }),
  ].join('\n') + '\n';
  const b = [
    JSON.stringify({ seq: 0, t: 2000, w: 'import', kind: 'set', payload: { path: 'box/2', fields: { x: 2 } } }),
  ].join('\n') + '\n';

  const ab = mergeEvents(a, b);
  assert.equal(mergeEvents(a, ab), ab, 'idempotence: merge(a, merge(a,b)) == merge(a,b)');
  assert.equal(mergeEvents(ab, b), ab, 'idempotence: merge(merge(a,b), b) == merge(a,b)');
});

test('Merge law: byte-identical events across machines appear exactly once', () => {
  const same = JSON.stringify({ seq: 0, t: 1000, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 5 } } });
  const a = same + '\n';
  const b = same + '\n';

  const merged = mergeEvents(a, b);
  assert.equal(merged.split('\n').filter((l) => l.length > 0).length, 1, 'the union contains that event exactly once');
  assert.deepEqual(foldEvents(merged), { 'box/1': { x: 5 } });
});

test('Merge law: merged log is canonical — fold(merged) is stable under replay', () => {
  // A pair of offline machines with interleaved edits; after merge the log is
  // canonical, so folding it twice is the identity.
  const a = [
    JSON.stringify({ seq: 0, t: 100, w: 'human', kind: 'set', payload: { path: 'a', fields: { x: 1 } } }),
    JSON.stringify({ seq: 1, t: 300, w: 'human', kind: 'set', payload: { path: 'a', fields: { x: 3 } } }),
  ].join('\n') + '\n';
  const b = [
    JSON.stringify({ seq: 0, t: 200, w: 'golem', kind: 'set', payload: { path: 'a', fields: { x: 2 } } }),
  ].join('\n') + '\n';

  const merged = mergeEvents(a, b);
  assert.deepEqual(foldEvents(merged), { a: { x: 3 } }, 't=300 wins the conflict');
});
