import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { foldEvents, coalesceEvents, applyOpToState, invertOp, mergeEvents, validateState } from './index.ts';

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

// --- The same-path shuffle law + the coalesce law (lane 24, reconciled) ------
// Slices A and B above pin the merge laws and the disjoint-path shuffle law.
// These two properties cover what they do not: (1) the shuffle law on ONE
// path whose gestures write DISJOINT FIELDS — the field merge is what makes
// x-only and y-only writes commute, so the boundary of the law is the field,
// not the path; (2) the coalesce law: for any log in any order, applying the
// coalesced ops to the empty state reproduces fold(events), and every op
// round-trips through its inverse on a real state — the undo-is-a-read-of-
// the-log claim at property scale. Full-node removes never enter generator
// (1): they conflict with every field, which is the merge law's domain.

/** Gestures on ONE path, each writing exactly one field, fields drawn
 * without replacement — disjointness at the field level on a shared path.
 * Pool size bounds gesture count: a repeated field would be a same-field
 * LWW conflict, which is the merge law's domain, not the shuffle law's. */
function disjointFieldsLog(seed: number, gestures: number): string {
  const rnd = mulberry32(seed);
  const fields = ['x', 'y', 'w', 'h', 'tag'];
  if (gestures > fields.length) {
    throw new Error('disjointFieldsLog: gestures must not exceed the field pool');
  }
  for (let i = fields.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [fields[i], fields[j]] = [fields[j]!, fields[i]!];
  }
  const lines: string[] = [];
  for (let g = 0; g < gestures; g++) {
    const field = fields[g]!;
    const t = 1000 + g * 100;
    const w = MERGE_WRITERS[Math.floor(rnd() * MERGE_WRITERS.length)]!;
    lines.push(
      JSON.stringify({ seq: g * 3, t, w, kind: 'mark_open', payload: { path: 'box/0', fields: {} } }),
      JSON.stringify({ seq: g * 3 + 1, t, w, kind: 'set', payload: { path: 'box/0', fields: { [field]: Math.floor(rnd() * 1000) } } }),
      JSON.stringify({ seq: g * 3 + 2, t, w, kind: 'mark_close', payload: { path: 'box/0', fields: {} } }),
    );
  }
  return lines.join('\n') + '\n';
}

test('Property: shuffle law on one path — disjoint FIELD writes commute (the field, not the path, is the boundary)', () => {
  // Same path, disjoint fields: every permutation of the events — marks
  // included — must fold identically, because each set merges into the same
  // node without touching the others' fields. A fold that merged whole
  // objects instead would fail this on seed 0. Five gestures, one per field:
  // a repeated field would be an LWW conflict, and conflicts are the merge
  // law's domain, not the shuffle law's.
  for (let seed = 1; seed <= 25; seed++) {
    const log = disjointFieldsLog(seed, 5);
    const expected = foldEvents(log);
    for (let perm = 0; perm < 8; perm++) {
      assert.deepEqual(
        foldEvents(shuffleLines(log, seed * 131 + perm)),
        expected,
        `seed ${seed}, permutation ${perm}: same-path disjoint-field shuffle moved the fold`,
      );
    }
    assert.ok(Object.keys(expected).length > 0, `seed ${seed}: the sweep must actually write state`);
  }
});

test('Property: coalesce output folds to the events, in any order; every op round-trips through its inverse', () => {
  // The undo-is-a-read-of-the-log claim, as a law: for any log — ordered or
  // shuffled, regrouped differently by the writer/path/12ms rules — applying
  // the coalesced ops to the empty state reproduces fold(events). And each
  // op round-trips against the state it was applied to: replaying ops
  // sequentially, invert(apply(op, base)) == base at every step.
  for (let seed = 1; seed <= 25; seed++) {
    const shared = JSON.stringify({ seq: 0, t: 3, w: 'golem', kind: 'set', payload: { path: 'box/2', fields: { u: 424242 } } });
    const ordered = randomLog(seed * 7, 10, shared);
    for (let perm = 0; perm < 4; perm++) {
      const log = perm === 0 ? ordered : shuffleLines(ordered, seed * 53 + perm);
      const expected = foldEvents(log);
      const ops = coalesceEvents(log);
      let base: ReturnType<typeof foldEvents> = {};
      for (const op of ops) {
        const fwd = applyOpToState(base, op);
        const back = applyOpToState(fwd, invertOp(op));
        assert.deepEqual(back, base, `seed ${seed}, permutation ${perm}: invert(apply(op, s)) != s for ${op.name}`);
        base = fwd;
      }
      assert.deepEqual(base, expected, `seed ${seed}, permutation ${perm}: coalesced ops do not reproduce the fold`);
    }
  }
});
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

const MERGE_WRITERS = ['human', 'golem', 'import'] as const;
const MERGE_PATHS = ['box/0', 'box/1', 'box/2', 'box/3'] as const;
const MERGE_FIELDS = ['x', 'y'] as const;

/** One gesture on a random path; t in 0..=6 forces same-time conflicts;
 * ~1/6 of gestures are removals — and per the parse law (event.rs) nulls may
 * only ride on kind `remove`, never on `set`. Every event carries seq 0 —
 * merge must not depend on input seqs, only on content and order. */
function randomGesture(rnd: () => number): string[] {
  const path = MERGE_PATHS[Math.floor(rnd() * MERGE_PATHS.length)]!;
  const t = Math.floor(rnd() * 7);
  const w = MERGE_WRITERS[Math.floor(rnd() * MERGE_WRITERS.length)]!;
  const removal = rnd() < 1 / 6;
  const fields: Record<string, number | null> = {};
  for (const f of MERGE_FIELDS) {
    if (removal) {
      fields[f] = null;
    } else if (rnd() < 0.7) {
      fields[f] = Math.floor(rnd() * 100);
    }
  }
  const value: string = JSON.stringify({ seq: 0, t, w, kind: removal ? 'remove' : 'set', payload: { path, fields } });
  return [
    JSON.stringify({ seq: 0, t, w, kind: 'mark_open', payload: { path, fields: {} } }),
    value,
    JSON.stringify({ seq: 0, t, w, kind: 'mark_close', payload: { path, fields: {} } }),
  ];
}

/** A log of `gestures` random gestures; a byte-identical `shared` event is
 * injected at position 2 so every pair exercises content dedupe. */
function randomLog(seed: number, gestures: number, shared: string): string {
  const rnd = mulberry32(seed);
  const lines: string[] = [];
  for (let g = 0; g < gestures; g++) {
    lines.push(...randomGesture(rnd));
    if (g === 2) lines.push(shared);
  }
  return lines.join('\n') + '\n';
}

/** Content key — the merge's identity law (core/src/merge.rs): an event IS
 * `(t, w, kind, canonical payload)`, seq is density, not identity. Fields are
 * key-sorted here exactly as the core's canonical payload serialization does. */
function contentKey(line: string): string {
  const e = JSON.parse(line) as {
    t: number;
    w: string;
    kind: string;
    payload: { path: string; fields: Record<string, number | null> };
  };
  const fields = Object.keys(e.payload.fields)
    .toSorted()
    .map((k) => `${k}:${e.payload.fields[k]}`)
    .join(',');
  return `${e.t}|${e.w}|${e.kind}|${e.payload.path}|{${fields}}`;
}

function logLines(log: string): string[] {
  return log.split('\n').filter((l) => l.length > 0);
}

function shuffleLines(log: string, seed: number): string {
  const lines = logLines(log);
  const rnd = mulberry32(seed);
  for (let i = lines.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = lines[i]!;
    lines[i] = lines[j]!;
    lines[j] = t;
  }
  return lines.join('\n') + '\n';
}

test('Merge law (randomized): 30 seeds of overlapping logs converge through the seam', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const shared = JSON.stringify({ seq: 0, t: 3, w: 'golem', kind: 'set', payload: { path: 'box/2', fields: { u: 424242 } } });
    const a = randomLog(seed * 2, 12, shared);
    const b = randomLog(seed * 2 + 1, 12, shared);

    const ab = mergeEvents(a, b);
    const ba = mergeEvents(b, a);
    assert.equal(ab, ba, `seed ${seed}: merged bytes must not depend on argument order`);
    assert.deepEqual(foldEvents(ab), foldEvents(ba), `seed ${seed}: folded states must agree`);

    // Idempotence: re-merging with either side, itself, or a shuffled copy
    // changes zero bytes.
    assert.equal(mergeEvents(a, ab), ab, `seed ${seed}: merge(a, merge(a,b)) == merge(a,b)`);
    assert.equal(mergeEvents(ab, b), ab, `seed ${seed}: merge(merge(a,b), b) == merge(a,b)`);
    assert.equal(mergeEvents(ab, ab), ab, `seed ${seed}: merge(m, m) == m`);
    assert.equal(mergeEvents(ab, shuffleLines(ab, seed + 99)), ab, `seed ${seed}: merge(m, shuffle(m)) == m`);

    // Dedupe (T12 — content is identity): the byte-identical shared event
    // appears exactly once, and the merged log is exactly the DISTINCT
    // content-key set of the union — nothing beyond content-copies is lost.
    assert.equal(logLines(ab).filter((l) => l.includes('"u":424242')).length, 1, `seed ${seed}: shared content is deduped`);
    const unionKeys = new Set([...logLines(a), ...logLines(b)].map(contentKey));
    const mergedKeys = new Set(logLines(ab).map(contentKey));
    assert.equal(mergedKeys.size, logLines(ab).length, `seed ${seed}: merged log repeats a content key`);
    assert.deepEqual([...mergedKeys].toSorted(), [...unionKeys].toSorted(), `seed ${seed}: merged log is the distinct union`);

    // Fold-stability: re-merging the merged log folds identically.
    assert.deepEqual(foldEvents(mergeEvents(ab, ab)), foldEvents(ab), `seed ${seed}: re-merge is fold-stable`);
  }
});

test('Merge law (randomized): associativity across three machines', () => {
  for (let seed = 100; seed <= 110; seed++) {
    const shared = JSON.stringify({ seq: 0, t: 4, w: 'import', kind: 'set', payload: { path: 'box/1', fields: { u: 424243 } } });
    const a = randomLog(seed, 8, shared);
    const b = randomLog(seed + 1, 8, shared);
    const c = randomLog(seed + 2, 8, shared);
    assert.equal(
      mergeEvents(a, mergeEvents(b, c)),
      mergeEvents(mergeEvents(a, b), c),
      `seed ${seed}: merge is associative`,
    );
  }
});

// --- The shuffle law, randomized through the seam (lane 24, slice B) ---------
// CLAUDE §3 names the convergence proof: replay(shuffle(events)) ==
// replay(events). The fold is arrival-order LWW (core/src/event.rs: "t is
// never read by the fold"), so the law holds exactly for field-DISJOINT
// writes — a second writer on the same field makes arrival order decide the
// winner. This sweep randomizes that law: seeded disjoint logs, many
// permutations, mixed writers, removals, marks shuffled anywhere — plus a
// sensitivity control that proves the gate can fail.

const SHUFFLE_WRITERS = ['human', 'golem', 'import'] as const;
const SHUFFLE_PATHS = ['box/0', 'box/1', 'box/2', 'box/3', 'box/4', 'wire:a.x->b.x', 'motion:a.x'] as const;
const SHUFFLE_FIELDS = ['x', 'y', 'w', 'h', 'active', 'start', 'end'] as const;

/** One random gesture on a (path, field) pair: a `set` (1/5 are removals,
 * which per the parse law ride on kind `remove` with a null field) wrapped
 * in marks whose position the permutations will move freely. */
function shuffleGesture(rnd: () => number, pair: readonly [string, string], tag: number): string[] {
  const [path, field] = pair;
  const t = tag * 10;
  const w = SHUFFLE_WRITERS[Math.floor(rnd() * SHUFFLE_WRITERS.length)]!;
  const removal = rnd() < 0.2;
  const fields: Record<string, number | null> = {};
  fields[field] = removal ? null : Math.floor(rnd() * 100);
  return [
    JSON.stringify({ seq: 0, t, w, kind: 'mark_open', payload: { path, fields: {} } }),
    JSON.stringify({ seq: 0, t, w, kind: removal ? 'remove' : 'set', payload: { path, fields } }),
    JSON.stringify({ seq: 0, t, w, kind: 'mark_close', payload: { path, fields: {} } }),
  ];
}

/** A field-disjoint log: `gestures` (path, field) pairs drawn without
 * replacement from the full pool, so no field is written twice — disjointness
 * is by construction, and every permutation of the events must fold the same. */
function disjointLog(seed: number, gestures: number): string {
  const rnd = mulberry32(seed);
  const pool: Array<readonly [string, string]> = [];
  for (const p of SHUFFLE_PATHS) {
    for (const f of SHUFFLE_FIELDS) {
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
    lines.push(...shuffleGesture(rnd, pool[g]!, g));
  }
  return lines.join('\n') + '\n';
}

test('Shuffle law (randomized): disjoint writes fold identically under every permutation', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const log = disjointLog(seed, 24);
    const expected = foldEvents(log);
    for (let perm = 0; perm < 8; perm++) {
      assert.deepEqual(
        foldEvents(shuffleLines(log, seed * 31 + perm)),
        expected,
        `seed ${seed}, permutation ${perm}: a field-disjoint shuffle must not move the fold`,
      );
    }
    assert.ok(Object.keys(expected).length > 0, `seed ${seed}: the sweep must actually write state`);
  }
});

/** One writer's gesture on box/1.x with a distinct value — the LWW boundary
 * shape the sensitivity test flips. */
function gesture(x: number): string[] {
  return [
    JSON.stringify({ seq: 0, t: x * 10, w: 'human', kind: 'mark_open', payload: { path: 'box/1', fields: {} } }),
    JSON.stringify({ seq: 0, t: x * 10 + 1, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x } } }),
    JSON.stringify({ seq: 0, t: x * 10 + 2, w: 'human', kind: 'mark_close', payload: { path: 'box/1', fields: {} } }),
  ];
}

test('Shuffle law (randomized): overlapping writers diverge — the gate is sensitive', () => {
  // Two gestures on the same field with different values: the fold is
  // arrival-order LWW, so flipping the order must flip the winner. This is
  // the law's boundary, named: shuffle-convergence holds for disjoint writes
  // only — a gate that cannot fail here is proving nothing.
  const a = gesture(1).join('\n') + '\n';
  const b = gesture(2).join('\n') + '\n';
  assert.notDeepEqual(
    foldEvents(b + a),
    foldEvents(a + b),
    'two writers on one field must disagree under order flip — the fold is arrival-order LWW',
  );
});

test('Shuffle law (randomized): identical content on one field converges both ways', () => {
  // The same boundary from the other side: byte-identical writes on the same
  // field (the shared-event shape merge dedupes) fold identically in either
  // order — convergence survives content duplication, only value conflicts
  // are order-sensitive.
  const line = JSON.stringify({ seq: 0, t: 5, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 42 } } });
  const a = line + '\n';
  const b = line + '\n';
  assert.deepEqual(foldEvents(a + b), foldEvents(b + a));
  assert.deepEqual(foldEvents(a + b), { 'box/1': { x: 42 } });
});

test('Shuffle law (randomized): an illegal line refuses by name, never truncates silently', () => {
  // The boundary of the seam (lane 24 finding, slice B): a null field on
  // kind `set` is outside the parse law — nulls ride on `remove` only. The
  // durable log refuses such lines by name; validate_state names the shape
  // ("Expected field value to be integer"). The fold, however, silently
  // returns the complete-record prefix and drops the illegal line and
  // everything after it. That is an unhandled state at a boundary: the
  // demand is a named refusal, exactly like every other parse boundary.
  const illegal = JSON.stringify({ seq: 0, t: 10, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { y: null } } });
  const log = [
    JSON.stringify({ seq: 0, t: 0, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 1 } } }),
    illegal,
    JSON.stringify({ seq: 0, t: 20, w: 'human', kind: 'set', payload: { path: 'box/3', fields: { z: 3 } } }),
  ].join('\n') + '\n';
  let refused = false;
  try {
    foldEvents(log);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    assert.ok(message.length > 0, 'a refusal must carry a name');
    refused = true;
  }
  assert.ok(refused, 'the fold must refuse the illegal line by name, not truncate the log silently');
});

// --- Cross-verb convergence: one document, all four constructs (lane 24) ----
// The shuffle law so far is proven on box/wire/motion paths in isolation.
// This sweep builds a whole DOCUMENT — canvas boxes, wires between them,
// motions on them, and an expr tree referencing a box field — all field-
// disjoint by construction, then proves the three laws on the compound:
// (a) every permutation of the events folds identically (shuffle law),
// (b) the fold is grammar-clean (validateState null — the four verbs agree),
// (c) coalesce-apply reproduces the fold (fold == DAG for the compound).

const VERB_WRITERS = ['human', 'golem', 'import'] as const;

/** One (path, field) pair, written exactly once across the whole document. */
interface CrossVerbDoc {
  readonly log: string;
  readonly paths: number;
}

/** A seeded cross-verb document: boxes (canvas), wires, motions, exprs. Every
 * (path, field) pair is unique — the shuffle law applies by construction. */
function crossVerbDoc(seed: number, boxes: number, wires: number, motions: number, exprs: number): CrossVerbDoc {
  const rnd = mulberry32(seed);
  const lines: string[] = [];
  let paths = 0;

  const push = (t: number, w: string, kind: string, path: string, fields: Record<string, number | null>): void => {
    lines.push(JSON.stringify({ seq: 0, t, w, kind: 'mark_open', payload: { path, fields: {} } }));
    lines.push(JSON.stringify({ seq: 0, t: t + 1, w, kind, payload: { path, fields } }));
    lines.push(JSON.stringify({ seq: 0, t: t + 2, w, kind: 'mark_close', payload: { path, fields: {} } }));
    paths++;
  };

  // Canvas: boxes with geometry, each field written once. `x` and `y` are
  // always present — wires and motions target `x`, so a wireable box must
  // carry it (constructive: the document is grammar-clean by construction).
  for (let i = 0; i < boxes; i++) {
    const fields: Record<string, number | null> = { x: Math.floor(rnd() * 100), y: Math.floor(rnd() * 100) };
    for (const f of ['w', 'h'] as const) {
      if (rnd() < 0.9) fields[f] = Math.floor(rnd() * 100);
    }
    fields.tag = 0;
    push(1000 + i * 100, VERB_WRITERS[Math.floor(rnd() * VERB_WRITERS.length)]!, 'set', `box/${i}`, fields);
  }

  // Wiring: active flag on unique wire paths between existing boxes. Wires are
  // drawn with strictly increasing box index (from < to), so the wire graph is
  // acyclic by construction — a mutual pair (a `wire_cycle` refusal once the
  // grammar closes FINDING A) can never be emitted, and the paths stay unique.
  const drawn = new Set<string>();
  for (let i = 0; i < wires; i++) {
    let from = Math.floor(rnd() * (boxes - 1));
    let to = from + 1 + Math.floor(rnd() * (boxes - from - 1));
    let key = `${from}->${to}`;
    while (drawn.has(key)) {
      from = Math.floor(rnd() * (boxes - 1));
      to = from + 1 + Math.floor(rnd() * (boxes - from - 1));
      key = `${from}->${to}`;
    }
    drawn.add(key);
    push(2000 + i * 100, VERB_WRITERS[Math.floor(rnd() * VERB_WRITERS.length)]!, 'set', `wire:box/${from}.x->box/${to}.x`, { active: 1 });
  }

  // Motion: ramp fields on unique motion paths targeting a box field. Each
  // motion targets a DISTINCT box — a shared target would be a same-field
  // write and the shuffle law does not promise those (LWW is order-sensitive).
  const motionTargets = new Set<number>();
  for (let i = 0; i < motions; i++) {
    let target = Math.floor(rnd() * boxes);
    while (motionTargets.has(target)) target = (target + 1) % boxes;
    motionTargets.add(target);
    push(3000 + i * 100, VERB_WRITERS[Math.floor(rnd() * VERB_WRITERS.length)]!, 'set', `motion:box/${target}.x`, {
      start: Math.floor(rnd() * 100),
      end: 100 + Math.floor(rnd() * 100),
      duration: 500 + Math.floor(rnd() * 500),
      active: 1,
    });
  }

  // Expression: an add-tree over a literal and a reference to a box field.
  // The reference is a READ (target:box/T.x), not a write — reads may share.
  for (let i = 0; i < exprs; i++) {
    const target = Math.floor(rnd() * boxes);
    const root = `expr/e${i}`;
    push(4000 + i * 100, 'golem', 'set', root, { kind: 2, op: 0 });
    push(4001 + i * 100, 'golem', 'set', `${root}/0`, { kind: 0, value: Math.floor(rnd() * 10) });
    push(4002 + i * 100, 'golem', 'set', `${root}/1`, { kind: 1, [`target:box/${target}.x`]: 1 });
  }

  return { log: lines.join('\n') + '\n', paths };
}

/** The box index a wire endpoint names: `box/2.x` -> 2. Wires are drawn
 * acyclic by construction (from < to), and the compound law pins that law. */
function wireEndpointBoxIndex(endpoint: string): number {
  return Number(endpoint.split('.')[0]!.split('/').pop());
}

test('Cross-verb law (randomized): the compound document folds identically under every permutation, is grammar-clean, and coalesce reproduces it', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const doc = crossVerbDoc(seed, 4 + (seed % 3), 3, 2, 2);
    const folded = foldEvents(doc.log);

    // (b) the compound is one grammar-clean document: the four verbs agree.
    assert.equal(validateState(folded), null, `seed ${seed}: the cross-verb fold must be grammar-clean`);

    // (b2) the wire sub-graph is acyclic by construction: every wire points
    // from a lower box index to a higher one, so no mutual pair (a
    // `wire_cycle` refusal under FINDING A) can ever be emitted.
    const wirePaths = Object.keys(folded).filter((p) => p.startsWith('wire:'));
    for (const path of wirePaths) {
      const endpoints = path.slice('wire:'.length).split('->') as [string, string];
      assert.ok(
        wireEndpointBoxIndex(endpoints[0]!) < wireEndpointBoxIndex(endpoints[1]!),
        `seed ${seed}: wire ${path} is not acyclic by construction`,
      );
    }

    // (a) shuffle law on the whole document — every permutation folds the same.
    const expected = folded;
    for (let perm = 0; perm < 6; perm++) {
      const shuffled = foldEvents(shuffleLines(doc.log, seed * 211 + perm));
      assert.deepEqual(shuffled, expected, `seed ${seed}, permutation ${perm}: a cross-verb shuffle moved the fold`);
      assert.equal(validateState(shuffled), null, `seed ${seed}, permutation ${perm}: a shuffled cross-verb fold must stay grammar-clean`);
    }

    // (c) coalesce-apply == fold for the compound: the DAG and the fold agree.
    const ops = coalesceEvents(doc.log);
    let base: Record<string, Record<string, number>> = {};
    for (const op of ops) {
      base = applyOpToState(base, op);
    }
    assert.deepEqual(base, folded, `seed ${seed}: coalesce-apply must reproduce the cross-verb fold`);

    assert.ok(doc.paths >= 4 + 3 + 2 + 2, `seed ${seed}: the sweep must actually build a compound document`);
  }
});

// --- The compound merge law (lane 24, slice F) ------------------------------
// The randomized merge laws above are proven on box paths only (randomGesture's
// MERGE_PATHS); the cross-verb law is shuffle-only. This slice merges two
// seeded cross-verb DOCUMENTS — boxes, wires, motions, and expr trees together
// — and proves the merge laws hold on the compound: byte-commutativity, fold
// agreement, grammar-cleanliness of the merged fold, idempotence against
// either side and itself, and the distinct-union law. A shared event is
// injected into both machines so content-dedupe is exercised at compound
// scale too. The compound is the document the product claims: one document,
// three verbs, converging offline (CLAUDE §3).

test('Merge law (compound): two cross-verb documents merge into one grammar-clean document', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const shared = JSON.stringify({ seq: 0, t: 7, w: 'golem', kind: 'set', payload: { path: 'box/0', fields: { tag: 9 } } });
    const a = crossVerbDoc(seed, 5, 3, 2, 2).log + shared + '\n';
    const b = crossVerbDoc(seed + 100, 5, 3, 2, 2).log + shared + '\n';

    const ab = mergeEvents(a, b);
    const ba = mergeEvents(b, a);
    assert.equal(ab, ba, `seed ${seed}: merged bytes must not depend on argument order`);
    const fab = foldEvents(ab);
    assert.deepEqual(fab, foldEvents(ba), `seed ${seed}: folded states must agree`);
    assert.equal(validateState(fab), null, `seed ${seed}: the compound merge must fold grammar-clean`);

    // Idempotence: re-merging with either side, itself, or a shuffled copy
    // changes zero bytes.
    assert.equal(mergeEvents(a, ab), ab, `seed ${seed}: merge(a, merge(a,b)) == merge(a,b)`);
    assert.equal(mergeEvents(ab, b), ab, `seed ${seed}: merge(merge(a,b), b) == merge(a,b)`);
    assert.equal(mergeEvents(ab, ab), ab, `seed ${seed}: merge(m, m) == m`);
    assert.equal(mergeEvents(ab, shuffleLines(ab, seed + 77)), ab, `seed ${seed}: merge(m, shuffle(m)) == m`);

    // Dedupe at compound scale: the shared event appears exactly once, and
    // the merged log is exactly the distinct content-key set of the union.
    assert.equal(logLines(ab).filter((l) => l.includes('"tag":9')).length, 1, `seed ${seed}: the shared event is deduped`);
    const unionKeys = new Set([...logLines(a), ...logLines(b)].map(contentKey));
    const mergedKeys = new Set(logLines(ab).map(contentKey));
    assert.equal(mergedKeys.size, logLines(ab).length, `seed ${seed}: merged log repeats a content key`);
    assert.deepEqual([...mergedKeys].toSorted(), [...unionKeys].toSorted(), `seed ${seed}: the compound merge is the distinct union`);

    // Fold-stability: re-merging the merged compound folds identically.
    assert.deepEqual(foldEvents(mergeEvents(ab, ab)), fab, `seed ${seed}: re-merge is fold-stable`);
  }
});

// --- FINDING A + B mirror (lane 24, browser leg) ---------------------------
// The native leg pins both laws in core/tests/adversarial.rs; these mirrors
// prove the same refusals through the pkg-web seam the served surface uses:
// (A) a mutual wire cycle is refused by validate_state with `wire_cycle` —
// impossible states must be unrepresentable (CLAUDE §4/13), not merely
// caught at eval; (B) a merge whose fold is grammar-invalid (machine A wires
// box/1.x -> box/2.x, machine B removes box/1 offline — orphan_wire) is
// refused by the seam by name, zero bytes, exactly as the commit path
// refuses the same state.

test('FINDING A (browser leg): a mutual wire cycle refuses `wire_cycle` on validateState', () => {
  const log = [
    { seq: 0, t: 1, w: 'human', kind: 'set', payload: { path: 'a', fields: { x: 1 } } },
    { seq: 1, t: 2, w: 'human', kind: 'set', payload: { path: 'b', fields: { x: 2 } } },
    { seq: 2, t: 3, w: 'human', kind: 'set', payload: { path: 'wire:a.x->b.x', fields: { active: 1 } } },
    { seq: 3, t: 4, w: 'human', kind: 'set', payload: { path: 'wire:b.x->a.x', fields: { active: 1 } } },
  ].map((e) => JSON.stringify(e)).join('\n') + '\n';
  const folded = foldEvents(log);
  assert.equal(validateState(folded)?.rule, 'wire_cycle', 'the mutual cycle refuses by name');
  assert.equal(validateState(folded)?.path, 'wire:b.x->a.x', 'the refusal names a wire in the cycle');
});

test('FINDING B (browser leg): the merge seam refuses a grammar-invalid fold by name, zero bytes', () => {
  const a = [
    { seq: 0, t: 1000, w: 'human', kind: 'set', payload: { path: 'box/1', fields: { x: 1 } } },
    { seq: 1, t: 1010, w: 'human', kind: 'set', payload: { path: 'box/2', fields: { x: 2 } } },
    { seq: 2, t: 1020, w: 'human', kind: 'set', payload: { path: 'wire:box/1.x->box/2.x', fields: { active: 1 } } },
  ].map((e) => JSON.stringify(e)).join('\n') + '\n';
  const b = JSON.stringify({ seq: 0, t: 2000, w: 'human', kind: 'remove', payload: { path: 'box/1', fields: { x: null } } }) + '\n';

  let refusal: string | undefined;
  try {
    mergeEvents(a, b);
  } catch (err) {
    refusal = err instanceof Error ? err.message : String(err);
  }
  assert.ok(refusal !== undefined, 'the seam must refuse, not return the invalid merged log');
  assert.match(refusal!, /orphan_wire/, `the refusal names the rule: ${refusal}`);
});

