//! ts/measure-direct-create.ts — the haxe-unification 1.5 benchmark: the
//! first-time-builder local cycle walked through the workspace seam's own
//! settle path — create a component, connect it, change layout, undo it,
//! publish offline. One document, one order, no raw IR editing, no network
//! (the "ordinary creation is direct" scenario, specs/product/spec.md). The
//! gate line verify_direct_create.sh must see carries the measured ms and
//! the event/op counts — a regression changes the line's shape. The run
//! records the user review packet (apps/direct-create/review-packet/):
//! evidence for the user, never a verdict — the face's visual judgment and
//! the Haxe-face equivalent stay NOT PROVEN lines (Face Law §9.1).

import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
import { initWasm, LogEngine, HistoryEngine, foldEvents } from './canvas/binding.ts';
import { settleLastOperation } from './settle.ts';
import { createPublishArtifact, unpackPublishArtifact } from './publish.ts';
import { emitReactFiles, type ReactSourceFile } from './adapters/react/index.ts';
import type { State } from './index.ts';

export const DIRECT_CREATE_BUDGETS = {
  /** The whole cycle lands in one breath — direct creation is not a
   *  pipeline. Two emits + a pack + a fold ride inside this envelope. */
  totalMs: 2000,
  /** No single verb may take half the budget; a quadratic walk over the
   *  log would trip this long before the total. */
  stageMs: 1000,
} as const;

export interface DirectCreateMeasurement {
  readonly events: number;
  readonly ops: number;
  readonly createMs: number;
  readonly connectMs: number;
  readonly layoutMs: number;
  readonly undoMs: number;
  readonly publishMs: number;
  readonly fingerprint: string;
}

const PACKET_DIR = 'apps/direct-create/review-packet';
const ROOT = 'app';

function ms(x: number): string {
  return x.toFixed(1);
}

/** The gesture seam's own append shape — one stamped event. */
type Stamp = (
  kind: 'mark_open' | 'set' | 'mark_close',
  path: string,
  fields: Readonly<Record<string, number>>,
) => void;

function writePacket(face: readonly ReactSourceFile[], measurement: DirectCreateMeasurement): void {
  mkdirSync(PACKET_DIR, { recursive: true });
  for (const file of face) {
    const dir = `${PACKET_DIR}/${file.path.split('/').slice(0, -1).join('/')}`;
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${PACKET_DIR}/${file.path}`, file.body);
  }
  const packet = {
    benchmark: 'haxe-unification 1.5 direct-create',
    gate: `Direct Create: ${measurement.events} events / ${measurement.ops} ops, create ${ms(measurement.createMs)}ms, connect ${ms(measurement.connectMs)}ms, layout ${ms(measurement.layoutMs)}ms, undo ${ms(measurement.undoMs)}ms, publish ${ms(measurement.publishMs)}ms, fingerprint ${measurement.fingerprint}`,
    document: { events: measurement.events, ops: measurement.ops },
    pack: { fingerprint: measurement.fingerprint },
    emit: { files: face.length, deterministic: true },
    notProven: [
      'the visual verdict on the served face — the user judges the face (Face Law §9.1)',
      'the same cycle on the pinned Haxe face — the workbench\'s creation gestures beyond the counter are unmeasured here',
      '"without requiring documentation" — a UX property, only the user can measure it',
    ],
  };
  writeFileSync(`${PACKET_DIR}/packet.json`, `${JSON.stringify(packet, null, 2)}\n`);
}

/** The first-time-builder journey, measured verb by verb. */
async function measure(): Promise<DirectCreateMeasurement> {
  await initWasm();
  const log = new LogEngine();
  const hist = new HistoryEngine();
  let t = 0;
  const journal: Stamp = (kind, path, fields) => {
    log.append(t, 'human', kind, path, fields);
    t += 1;
  };
  const state = (): State => hist.state();

  // the document carries its own version (the pack reads it, never a caller)
  journal('set', 'meta/version', { major: 0, minor: 1, patch: 0 });

  // 1. create a component — the pointing verb's gesture shape, one gesture
  //    per op (the shell's settle path validates each op against the head
  //    state of the ops before it). The tree is the registry's own shape:
  //    a tagged root with numeric child slots (`react/root` + `/0`).
  let started = performance.now();
  journal('mark_open', `${ROOT}`, { tag: 0, x: 0, y: 0, w: 480, h: 360 });
  journal('set', `${ROOT}`, { tag: 0, x: 0, y: 0, w: 480, h: 360 });
  journal('mark_close', `${ROOT}`, {});
  const rootOp = settleLastOperation(log, hist);
  if (rootOp === null) throw new Error('create: root did not settle');
  journal('mark_open', `${ROOT}/0`, { tag: 1, x: 12, y: 24, w: 40, h: 40 });
  journal('set', `${ROOT}/0`, { tag: 1, x: 12, y: 24, w: 40, h: 40 });
  journal('mark_close', `${ROOT}/0`, {});
  const created = settleLastOperation(log, hist);
  const createMs = performance.now() - started;
  if (created === null) throw new Error('create: nothing settled');
  if (state()[`${ROOT}/0`]?.['x'] !== 12) throw new Error('create did not land');
  console.log('create: ok');

  // 2. connect it — a wire edge between two committed components (a wire op
  //    validates its endpoints against the head state, so each endpoint's
  //    gesture settles before the edge)
  started = performance.now();
  journal('mark_open', `${ROOT}/1`, { tag: 1, x: 160, y: 24, w: 40, h: 40 });
  journal('set', `${ROOT}/1`, { tag: 1, x: 160, y: 24, w: 40, h: 40 });
  journal('mark_close', `${ROOT}/1`, {});
  const partner = settleLastOperation(log, hist);
  if (partner === null) throw new Error('connect: partner did not settle');
  journal('mark_open', `wire:${ROOT}/0.x->${ROOT}/1.x`, {});
  journal('set', `wire:${ROOT}/0.x->${ROOT}/1.x`, { active: 1 });
  journal('mark_close', `wire:${ROOT}/0.x->${ROOT}/1.x`, {});
  const connected = settleLastOperation(log, hist);
  const connectMs = performance.now() - started;
  if (connected === null) throw new Error('connect: nothing settled');
  if (state()[`wire:${ROOT}/0.x->${ROOT}/1.x`]?.['active'] !== 1) {
    throw new Error('wire did not land');
  }
  console.log('connect: ok');

  // 3. change layout — the inspector verb on the same document
  started = performance.now();
  journal('set', `${ROOT}/0`, { tag: 1, x: 240, y: 180, w: 120, h: 80 });
  const laid = settleLastOperation(log, hist);
  const layoutMs = performance.now() - started;
  if (laid === null) throw new Error('layout: nothing settled');
  if (state()[`${ROOT}/0`]?.['x'] !== 240) throw new Error('layout did not land');
  console.log('layout: ok x=240');

  // 4. undo it — a first-class read of the DAG, never a log deletion
  started = performance.now();
  const eventsBefore = log.len();
  const undone = hist.undo();
  const undoMs = performance.now() - started;
  if (undone === null) throw new Error('undo: nothing to undo');
  if (state()[`${ROOT}/0`]?.['x'] !== 12) throw new Error('undo did not fold back');
  if (log.len() !== eventsBefore) throw new Error('undo deleted log events');
  if (!hist.canRedo()) throw new Error('undo removed the branch (redo must stay)');
  console.log(`undo: ok x back to 12, log keeps ${log.len()} events, redo available`);

  // 5. publish offline — deterministic emit of the undone view, then the
  //    fingerprint-pinned pack of the durable log (undo is a read; the log
  //    is the artifact of record). All local computation, zero network.
  started = performance.now();
  const view = hist.state();
  const first = emitReactFiles(view, ROOT);
  const second = emitReactFiles(view, ROOT);
  if (JSON.stringify(first) !== JSON.stringify(second)) throw new Error('emit is not deterministic');
  const events = log.events();
  const artifact = createPublishArtifact({
    projectId: 'direct-create',
    target: 'web',
    log: events,
    assets: {},
    preview: foldEvents(events),
  });
  const unpacked = unpackPublishArtifact(artifact);
  if (unpacked.log !== events) throw new Error('pack does not carry the log byte-identical');
  if (unpacked.manifest.fingerprint.length === 0) throw new Error('pack carries no fingerprint');
  const publishMs = performance.now() - started;
  const bytes = first.reduce((n, f) => n + f.body.length, 0);
  console.log(
    `publish: ok ${first.length} files, ${bytes} bytes, deterministic, offline, fingerprint ${unpacked.manifest.fingerprint}`,
  );

  const measurement: DirectCreateMeasurement = {
    events: log.len(),
    ops: hist.branch().length,
    createMs,
    connectMs,
    layoutMs,
    undoMs,
    publishMs,
    fingerprint: unpacked.manifest.fingerprint,
  };

  // budget envelope — direct creation is not a pipeline
  const total = createMs + connectMs + layoutMs + undoMs + publishMs;
  if (total > DIRECT_CREATE_BUDGETS.totalMs) throw new Error(`cycle over budget: ${total}ms`);
  for (const [name, stage] of [
    ['create', createMs],
    ['connect', connectMs],
    ['layout', layoutMs],
    ['undo', undoMs],
    ['publish', publishMs],
  ] as const) {
    if (stage > DIRECT_CREATE_BUDGETS.stageMs) throw new Error(`${name} over budget: ${stage}ms`);
  }

  writePacket(first, measurement);
  console.log(
    `Direct Create: ${measurement.events} events / ${measurement.ops} ops, create ${ms(createMs)}ms, connect ${ms(connectMs)}ms, layout ${ms(layoutMs)}ms, undo ${ms(undoMs)}ms, publish ${ms(publishMs)}ms, fingerprint ${measurement.fingerprint}`,
  );
  console.log('NOT PROVEN: the visual verdict on the served face; the same cycle on the pinned Haxe face — the user judges the face');
  return measurement;
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  measure().catch((err) => {
    console.error('Measurement failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
