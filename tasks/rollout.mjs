//! Lane: dogfood-rollout (openspec/changes/agentic-loop/, batch 2). A
//! rollout pass is a measured act: emit from the closed template registry,
//! fold, run the full gate set, measure with the read lanes' numbers
//! (events, ops, emitted bytes, fold ms, solves at 320/768/1440), and
//! journal one observation record per rollout — the measurement IS the
//! observation. No observation without a completed gate run
//! (`rollout_ungated`); no estimated number (`rollout_unmeasured`); no
//! measurement from outside the gates (`rollout_invented_measurement`).
//! The registry and the corpus directory are inputs; nothing here mutates
//! the registry (read-only, templates lane).

import { performance } from 'node:perf_hooks';
import { foldEvents } from '../ts/canvas/binding.ts';
import { gateTemplate } from '../templates/gate.ts';
import { byId as registryById } from '../templates/registry.ts';
import { projectFrames, VIEWPORTS } from '../ts/layout/frame.ts';
import { journalGeneration } from './corpus/journal.mjs';

const ALLOWED_KEYS = new Set(['briefId', 'templateId', 'archetype', 'model', 'timestamp', 'corpusDir', 'registry']);

/** One rollout pass: emit -> fold -> gates -> measure -> observe. */
export async function runRollout(input) {
  for (const key of Object.keys(input)) {
    if (!ALLOWED_KEYS.has(key)) return { refusal: 'rollout_invented_measurement', bytesAppended: 0 };
  }
  if (typeof input.briefId !== 'string' || input.briefId === ''
    || typeof input.templateId !== 'string' || input.templateId === ''
    || typeof input.archetype !== 'string' || typeof input.model !== 'string'
    || !Number.isInteger(input.timestamp)) {
    return { refusal: 'rollout_ungated', bytesAppended: 0 };
  }

  const registry = input.registry ?? { byId: registryById };
  const template = registry.byId(input.templateId);
  if (template === null || template === undefined) {
    return { refusal: 'rollout_ungated', bytesAppended: 0 };
  }

  const log = template.build();
  const started = performance.now();
  const gate = gateTemplate(template, foldEvents);
  const foldMs = Math.max(0, Math.round(performance.now() - started));
  if (!Number.isFinite(foldMs)) return { refusal: 'rollout_unmeasured', bytesAppended: 0 };

  const frame = projectFrames(log);
  const solves = {};
  const layoutRefusals = [];
  for (const width of VIEWPORTS) {
    const key = String(width);
    const result = frame.frames[VIEWPORTS.indexOf(width)];
    solves[key] = result.kind === 'ok' ? 1 : 0;
    if (result.kind === 'refusal') {
      layoutRefusals.push({ rule: result.refusal.rule, path: `${result.refusal.path} @${width}px` });
    }
  }

  const counts = frame.counts;
  if (!Number.isInteger(counts.events) || !Number.isInteger(counts.ops)) {
    return { refusal: 'rollout_unmeasured', bytesAppended: 0 };
  }

  const refusals = [
    ...(gate.refusal !== null ? [gate.refusal] : []),
    ...layoutRefusals,
  ];

  const observation = {
    kind: 'generation',
    briefId: input.briefId,
    templateId: template.id,
    archetype: input.archetype,
    model: input.model,
    gateResult: gate.ok ? 'pass' : 'fail',
    events: counts.events,
    ops: counts.ops,
    bytes: gate.bytes,
    components: gate.components,
    foldMs,
    solves,
    refusals,
    userVerdict: 'pending',
    timestamp: input.timestamp,
    fileName: `${input.briefId}-${template.id}.json`,
  };

  const journaled = journalGeneration(input.corpusDir, observation);
  if ('refusal' in journaled) return { refusal: 'rollout_unmeasured', bytesAppended: 0 };
  return { ok: { observation, path: journaled.ok.path } };
}
