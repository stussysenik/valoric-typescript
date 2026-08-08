//! apps/showcase/smoke.ts — the lab's data path, proven under node before any
//! browser leg: the exact inputs the page wires (stagedProvider with the
//! behavior-bad first packet, the repair tape, the ORDER work order, a memory
//! store, an auto-accepting human) must close every claim the page prints.
//! Run: node --experimental-strip-types apps/showcase/smoke.ts

import { initWasm, foldEvents, LogEngine, HistoryEngine, hashOp, validateOpAgainstState } from '../../ts/canvas/binding.ts';
import { validateState } from '../../ts/index.ts';
import { runModelLoop } from '../model-contract/live-loop.ts';
import { evaluatePlanEvidence, evaluateRuntimeEvidence } from '../model-contract/plan.ts';
import { stagedProvider, BRIEF, ORDER, BEHAVIOR, BEHAVIOR_BAD } from '../model-contract/tape.ts';
import { memoryPersistIo, replayLog, rebuildDag } from '../../ts/persist.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';
import { renderResponsiveScene } from '../../ts/layout/responsive.ts';
import { renderWires } from '../../ts/wiring/index.ts';

const nodeOf = (endpoint: string): string | null => {
  const dot = endpoint.lastIndexOf('.');
  return dot <= 0 ? null : endpoint.slice(0, dot);
};

const fieldOf = (endpoint: string): string => endpoint.slice(endpoint.lastIndexOf('.') + 1);

await initWasm();

let tick = 0;
const { provider, callCount } = stagedProvider({ first: BEHAVIOR_BAD, repair: BEHAVIOR, refusals: 1 });
const report = await runModelLoop({
  workOrder: ORDER,
  brief: BRIEF,
  target: 'react',
  store: memoryPersistIo(),
  clock: () => (tick += 1),
  humanAccept: () => ({ accepted: true }),
  provider,
});

const failures: string[] = [];
const check = (ok: boolean, label: string): void => {
  if (ok) console.log(`PASS ${label}`);
  else failures.push(label);
};

check(report.state !== null, 'run produced a folded document');
check(report.stages.length === 5, `five stages accepted (${report.stages.length})`);
check(report.stages.every((s) => s.accepted), 'every stage accepted');
check(report.plan !== null && report.plan.regions.length === 3, 'typed plan: 3 regions');
check(report.refusals.length > 0, `behavior-bad refusal recorded (${report.refusals.length})`);
check(report.repairTicks !== null && report.repairTicks >= 0, 'repair ticks measured');
check(report.repairIsCheaperThanManual, 'repair cheaper than the 240 s manual baseline');
check(report.publishDeterministic && report.reopenFolds, 'publish deterministic + reopens to the same fold');
check(report.cost.costUsd >= 0, 'cost accounted');

const state = report.state;
if (state !== null) {
  check(validateState(state) === null, 'fold is valid canonical state');
  if (report.plan !== null) {
    check(evaluatePlanEvidence(state, report.plan).length === 0, 'plan evidence passes');
    check(evaluateRuntimeEvidence(state, report.plan).length === 0, 'runtime evidence passes');
  }
  const root = Object.keys(state).find(
    (path) => !path.startsWith('wire:') && !path.startsWith('layout:') && !path.startsWith('expr/') && !path.startsWith('meta/') && typeof state[path]?.['tag'] === 'number',
  );
  check(root !== undefined, 'scene root found');
  if (root !== undefined) {
    const files = emitReactFiles(state, root);
    check(files.length >= 1, `react artifact emits ${files.length} files`);
    check(files.every((f) => f.body.length > 0), 'every emitted file has bytes');
  }
  for (const width of [320, 768, 1440] as const) {
    check(renderResponsiveScene(state, width).kind === 'ok', `responsive solver ok at ${width}`);
  }
}

console.log(`provider calls: ${callCount()}`);

// The preview click path, proven headlessly: boot the loop's log, find the
// wire, journal one human click (validate-gated), re-fold — the count must
// increment exactly once and the fold must stay valid.
{
  const engine = new LogEngine();
  const hist = new HistoryEngine();
  replayLog(report.log, engine);
  rebuildDag(engine, hist);
  const before = foldEvents(engine.events());
  const wire = renderWires(before).find((w) => w.active === 1 && nodeOf(w.from) === 'btn/order');
  check(wire !== undefined, 'click: active wire found from btn/order');
  if (wire !== undefined) {
    const fromNode = nodeOf(wire.from);
    const toNode = nodeOf(wire.to);
    const toField = fieldOf(wire.to);
    const current = fromNode !== null && toNode !== null ? (before[toNode]?.[toField] ?? 0) : 0;
    const op = hashOp({
      name: 'showcase:click',
      fwd: { [fromNode ?? '']: { [fieldOf(wire.from)]: 1 }, [toNode ?? '']: { [toField]: current + 1 } },
      inv: { [fromNode ?? '']: { [fieldOf(wire.from)]: null }, [toNode ?? '']: { [toField]: null } },
      from: 0,
      to: 0,
    });
    const refusal = validateOpAgainstState(before, op);
    check(refusal === null, 'click: op passes validateOpAgainstState');
    if (refusal === null) {
      engine.append(1, 'human', 'mark_open', 'doc', {});
      for (const [path, fields] of Object.entries(op.fwd)) {
        const sets: Record<string, number> = {};
        for (const [field, value] of Object.entries(fields)) {
          if (value !== null) sets[field] = value;
        }
        engine.append(1, 'human', 'set', path, sets);
      }
      engine.append(1, 'human', 'mark_close', 'doc', {});
      hist.commit(op.name, op);
      const after = foldEvents(engine.events());
      check((after[toNode ?? '']?.[toField] ?? 0) === 1, 'click: order count incremented to 1');
      check(validateState(after) === null, 'click: fold stays valid canonical state');
    }
  }
}

if (failures.length > 0) {
  console.error(`FAIL ${failures.length}: ${failures.join('; ')}`);
  process.exit(1);
}
console.log('smoke: PASS — every claim the page prints is proven under node');
