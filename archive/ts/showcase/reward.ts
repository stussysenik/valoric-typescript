//! GS-4: the mechanical reward — the agentic loop's sensory organ (SR-7.2).
//!
//! Two legs, both fully offline-deterministic (a test process stays keyless, so
//! `propose` falls back to the showcase MOCK_TAPE — never a live API):
//!   1. Rejection rate: `measureRate` over the showcase brief's frozen prompt
//!      set. MUST stay <= thresholds.json `maxRejectionRate`.
//!   2. Depth / component-count gate (generation-quality): every *accepted*
//!      proposal is reconstructed from its Op, converted via `toApp`, and its
//!      tree measured. An app passes if depth >= minDepth and its node count is
//!      within [minComponents, maxComponents] (the SHOWCASE_BRIEF budget).
//!
//! Printed exactly as the spec demands:
//!   `MECHANICAL_REWARD: <n>/<n> PASS, rejection_rate=<pct>`

import { measureRate, type ProposeFn } from '../gl-rate.ts';
import { propose, SHOWCASE_FROZEN_PROMPTS } from '../golem/index.ts';
import { initWasm, validateOpAgainstState } from '../canvas/binding.ts';
import { toApp } from '../ir/toApp.ts';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import type { Node, NodeKind } from '../ir/toApp.ts';
import type { Op, State } from '../index.ts';

export interface Thresholds {
  readonly maxRejectionRate: number;
  readonly minDepth: number;
  readonly minComponents: number;
  readonly maxComponents: number;
}

export interface ShowcaseReward {
  readonly total: number;
  readonly passed: number;
  readonly refused: number;
  readonly qualityFailed: number;
  readonly ratePct: number;
}

function loadThresholds(): Thresholds {
  const raw = readFileSync(`${process.cwd()}/apps/showcase/thresholds.json`, 'utf8');
  return JSON.parse(raw) as Thresholds;
}

/** Kids of a node kind, if it has them — the shape every container shares. */
function kidsOf(k: NodeKind): readonly { id: string; k: NodeKind }[] {
  if ('kids' in k) return k.kids;
  return [];
}

/** Component count (nodes) and max tree depth of an App subtree. */
function measureTree(node: Node): { components: number; depth: number } {
  const kids = kidsOf(node.k);
  if (kids.length === 0) return { components: 1, depth: 1 };
  let components = 1;
  let maxKidDepth = 0;
  for (const kid of kids) {
    const sub = measureTree({ id: kid.id, k: kid.k, style: {}, role: 'none' });
    components += sub.components;
    if (sub.depth > maxKidDepth) maxKidDepth = sub.depth;
  }
  return { components, depth: 1 + maxKidDepth };
}

/** Reconstruct the proposed State by applying an Op's fwd diff to a base. */
function applyFwd(base: State, fwd: Op['fwd']): State {
  const out: Record<string, Record<string, number>> = {};
  for (const [path, fields] of Object.entries(base)) out[path] = { ...fields };
  for (const [path, fields] of Object.entries(fwd)) {
    if (fields === null) {
      delete out[path];
      continue;
    }
    const cur: Record<string, number> = { ...out[path] };
    for (const [k, v] of Object.entries(fields)) {
      if (v === null) delete cur[k];
      else cur[k] = v;
    }
    out[path] = cur;
  }
  return out;
}

/**
 * The gate for one accepted proposal: convert the reconstructed State and
 * measure it. Returns true when the app meets the depth + component bounds.
 * A `toApp` refusal (no canonical representation) is a quality failure.
 */
function passesQualityGate(state: State, t: Thresholds): boolean {
  const app = toApp(state);
  if (app instanceof Error) return false;
  const { components, depth } = measureTree(app.root);
  return depth >= t.minDepth && components >= t.minComponents && components <= t.maxComponents;
}

export async function measureShowcaseReward(
  proposeFn: ProposeFn = propose,
  thresholds: Thresholds = loadThresholds(),
  prompts: readonly string[] = SHOWCASE_FROZEN_PROMPTS,
): Promise<ShowcaseReward> {
  await initWasm();

  // Leg 1 — rejection rate over the showcase frozen prompt set.
  const rate = await measureRate(proposeFn, validateOpAgainstState, {}, prompts);

  // Leg 2 — depth/component-count gate over the *accepted* proposals.
  // Re-propose the non-refused prompts (deterministic: same keyless tape) and
  // measure each resulting app against the quality bounds.
  const refusedPrompts = new Set(rate.refusals.map((r) => r.prompt));
  let qualityFailed = 0;
  /* eslint-disable no-await-in-loop — sequential by design: the measurement
     order is the frozen prompt order, and determinism is the point. */
  for (const prompt of prompts) {
    if (refusedPrompts.has(prompt)) continue;
    const op = await proposeFn(prompt, {});
    const state = applyFwd({}, op.fwd);
    if (!passesQualityGate(state, thresholds)) qualityFailed += 1;
  }

  const passed = rate.total - rate.refused - qualityFailed;
  return {
    total: rate.total,
    passed,
    refused: rate.refused,
    qualityFailed,
    ratePct: rate.ratePct,
  };
}

/** The spec-mandated gate line. */
export function formatReward(r: ShowcaseReward): string {
  return `MECHANICAL_REWARD: ${r.passed}/${r.total} PASS, rejection_rate=${r.ratePct.toFixed(1)}%`;
}

async function main(): Promise<void> {
  const thresholds = loadThresholds();
  const reward = await measureShowcaseReward(propose, thresholds);
  console.log(formatReward(reward));
  if (reward.ratePct > thresholds.maxRejectionRate) {
    throw new Error(
      `rejection rate ${reward.ratePct.toFixed(1)}% exceeds threshold ${thresholds.maxRejectionRate}%`,
    );
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error('Mechanical reward failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
