//! GS-5: the showcase generation journal — the agentic loop's verdict slot.
//!
//! The mechanical facts (GS-4 rejection rate + depth/component quality gate)
//! are measured and journaled deterministically. `userVerdict` defaults to
//! `pending` and is USER-OWNED — the agent never self-certifies it (Face Law
//! §9). The verify script prints `USER_VERDICT` + a review packet path and
//! exits 0 even when pending; the lessons delta (`tasks/lessons.mjs`) flags
//! records pending > 1 session (SR-7.2).
//!
//! The timestamp is a record input (the caller owns the clock — corpus rule),
//! so this module stays deterministic for a fixed input set.

import { journalGeneration } from '../../tasks/corpus/journal.mjs';
import { measureShowcaseReward, formatReward } from './reward.ts';
import { SHOWCASE_BRIEF } from '../golem/brief.ts';
import type { ShowcaseBrief } from '../golem/brief.ts';
import { SHOWCASE_FROZEN_PROMPTS } from '../golem/index.ts';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ShowcaseReward } from './reward.ts';

export interface ShowcaseGenerationRecord {
  readonly kind: 'generation';
  readonly briefId: string;
  readonly archetype: string;
  readonly model: string;
  readonly gateResult: 'pass' | 'fail';
  readonly refusals: readonly { rule: string; path: string }[];
  readonly mechanical: {
    readonly rewardLine: string;
    readonly total: number;
    readonly passed: number;
    readonly refused: number;
    readonly qualityFailed: number;
    readonly ratePct: number;
  };
  readonly userVerdict: 'accepted' | 'refused' | 'pending';
  readonly timestamp: number;
}

export interface JournalInputs {
  /** Epoch-ms for the record + file name. Defaults to the showcase baseline. */
  readonly timestamp?: number | undefined;
  /** 'accepted' | 'refused' | 'pending' — user-owned; defaults to pending. */
  readonly userVerdict?: 'accepted' | 'refused' | 'pending' | undefined;
  readonly corpusDir?: string | undefined;
  readonly packetDir?: string | undefined;
  /** Journal to the corpus (durable memory). Defaults to false so the verify
   *  gate runs repeatably without churning the corpus. */
  readonly journalToCorpus?: boolean | undefined;
  /** Showcase brief to generate. Defaults to the task-board baseline. */
  readonly brief?: ShowcaseBrief | undefined;
  /** Model label recorded on the corpus record. Defaults to the showcase tape. */
  readonly model?: string | undefined;
  /** Frozen prompt set for the GS-4 mechanical reward. Defaults to the
   *  task-board set; a second brief passes its own for the GS-6 comparison. */
  readonly prompts?: readonly string[] | undefined;
}

export interface JournalResult {
  readonly record: ShowcaseGenerationRecord;
  readonly recordPath: string | null;
  readonly packetPath: string;
  readonly verdict: 'accepted' | 'refused' | 'pending';
}

/** The refusal set actually applied — drawn from the brief, named for the
 *  corpus so the lessons delta can rank them. */
function briefRefusals(brief: ShowcaseBrief): readonly { rule: string; path: string }[] {
  return brief.refusals.map((rule) => ({ rule, path: 'brief' }));
}

/**
 * Measure, journal, and packetize one showcase generation. The mechanical
 * facts come from the GS-4 reward; the verdict is an input (user-owned).
 * Deterministic for a fixed `timestamp` + `userVerdict`: the same inputs
 * write the same record bytes and the same packet.
 */
export async function journalShowcaseGeneration(
  inputs: JournalInputs = {},
): Promise<JournalResult> {
  const {
    timestamp = 1786215120000,
    userVerdict = 'pending',
    corpusDir = join(process.cwd(), 'tasks', 'corpus'),
    packetDir = join(process.cwd(), 'apps', 'showcase', 'review-packet'),
    journalToCorpus = false,
    brief = SHOWCASE_BRIEF,
    model = 'showcase-tape',
    prompts = SHOWCASE_FROZEN_PROMPTS,
  } = inputs ?? {};

  const reward: ShowcaseReward = await measureShowcaseReward(undefined, undefined, prompts);
  const gateResult: 'pass' | 'fail' = reward.ratePct <= 10.0 && reward.qualityFailed === 0 ? 'pass' : 'fail';

  const record: ShowcaseGenerationRecord = {
    kind: 'generation',
    briefId: brief.archetype,
    archetype: brief.archetype,
    model,
    gateResult,
    refusals: briefRefusals(brief),
    mechanical: {
      rewardLine: formatReward(reward),
      total: reward.total,
      passed: reward.passed,
      refused: reward.refused,
      qualityFailed: reward.qualityFailed,
      ratePct: reward.ratePct,
    },
    userVerdict,
    timestamp,
  };

  let recordPath: string | null = null;
  if (journalToCorpus) {
    const written = journalGeneration(corpusDir, record);
    // A valid `generation` record always journals successfully; the refusal
    // branch is for malformed/unknown-kind inputs, which never reach here.
    recordPath = 'ok' in written ? written.ok.path : null;
  }

  const packetPath = writeReviewPacket(packetDir, record);

  return { record, recordPath, packetPath, verdict: userVerdict };
}

/** Deterministic review packet: states the mechanical facts and the verdict
 *  slot, names what is NOT PROVEN (Face Law §9 — the face is the user's). */
function writeReviewPacket(dir: string, record: ShowcaseGenerationRecord): string {
  mkdirSync(dir, { recursive: true });
  const title = `Valoric review packet — ${record.briefId}`;
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
:root{--bg:#0e0e10;--surface:#17171c;--border:#2c2c35;--text:#ededf0;--textDim:#9a9aa6;--textFaint:#63636e;--accent:#5c7cff;--danger:#ff5c5c;--ok:#46c98a;--type-body:13px;--sp-8:8px;--sp-12:12px;--sp-16:16px;--radius:4px;--hair:1px}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:var(--type-body) ui-monospace,SFMono-Regular,Menlo,monospace}
main{padding:var(--sp-16)}
header{border:var(--hair) solid var(--border);border-radius:var(--radius);padding:var(--sp-12);background:var(--surface)}
h1{font-size:var(--type-body);margin:0 0 var(--sp-8);text-transform:uppercase;letter-spacing:.08em;color:var(--textDim)}
.verdict{color:var(--accent)}
.verdict.pending{color:var(--accent)}
.verdict.accepted{color:var(--ok)}
.verdict.refused{color:var(--danger)}
.not-proven{color:var(--textFaint);margin:var(--sp-8) 0 0;font-size:11px}
.panel{margin-top:var(--sp-12);border:var(--hair) solid var(--border);border-radius:var(--radius);padding:var(--sp-8);background:var(--surface);font-size:12px;color:var(--textDim)}
.panel strong{display:block;margin-bottom:var(--sp-8);color:var(--textFaint);font-size:11px;text-transform:uppercase;letter-spacing:.08em}
.metric{display:flex;justify-content:space-between;padding:2px 0}
.metric b{color:var(--text);font-weight:600}
ul{margin:var(--sp-8) 0 0;padding-left:16px}
li{margin:2px 0}
</style>
</head>
<body>
<main>
<header>
<h1>${title}</h1>
<div class="verdict ${record.userVerdict}">USER_VERDICT: ${record.userVerdict}</div>
<p class="not-proven">NOT PROVEN: the visual face, copy quality, and human usefulness are the user's verdict (Face Law §9). This packet states mechanical facts only; it never self-certifies the face.</p>
</header>
<section class="panel">
<strong>Mechanical reward (GS-4)</strong>
<div class="metric"><span>gate line</span><b>${record.mechanical.rewardLine}</b></div>
<div class="metric"><span>passed</span><b>${record.mechanical.passed}/${record.mechanical.total}</b></div>
<div class="metric"><span>refused</span><b>${record.mechanical.refused}</b></div>
<div class="metric"><span>quality-failed</span><b>${record.mechanical.qualityFailed}</b></div>
<div class="metric"><span>rejection rate</span><b>${record.mechanical.ratePct.toFixed(1)}%</b></div>
</section>
<section class="panel">
<strong>Brief</strong>
<div class="metric"><span>archetype</span><b>${record.archetype}</b></div>
<div class="metric"><span>model</span><b>${record.model}</b></div>
<div class="metric"><span>gate</span><b>${record.gateResult}</b></div>
</section>
<section class="panel">
<strong>Refusals applied</strong>
<ul>${record.refusals.map((r) => `<li>${r.rule} <span style="color:var(--textFaint)">(${r.path})</span></li>`).join('')}</ul>
</section>
</main>
</body>
</html>
`;
  const packetPath = join(dir, 'index.html');
  writeFileSync(packetPath, html, 'utf8');
  return packetPath;
}
