//! Lane: lessons-delta (openspec/changes/agentic-loop/, batch 1). The
//! policy update is a diff, never prose: this headless fold turns every
//! corpus record newer than the last delta into ranked refusal classes,
//! named pending verdicts, and reveal-to-mechanism routes. A lesson that
//! cites no requirement and no gate refuses (`loop_unevidenced`) with
//! zero bytes; a metric that is not derived from the corpus records
//! refuses (`loop_invented_metric`). The fold never reads a wall-clock.

import { readCorpus } from './corpus/journal.mjs';

/** Rank refusal classes by raw frequency; ties break on rule name. */
function rankClasses(records) {
  const counts = {};
  for (const record of records) {
    if (record.gateResult !== 'fail' || !Array.isArray(record.refusals)) continue;
    for (const refusal of record.refusals) {
      if (typeof refusal === 'object' && refusal !== null && typeof refusal.rule === 'string') {
        counts[refusal.rule] = (counts[refusal.rule] ?? 0) + 1;
      }
    }
  }
  return Object.entries(counts)
    .map(([rule, count]) => ({ rule, count }))
    .toSorted((a, b) => (b.count - a.count) || (a.rule < b.rule ? -1 : a.rule > b.rule ? 1 : 0));
}

/** The delta fold. `since` is the last-delta timestamp (or null); lessons
 * must cite a requirement, a gate, and a mechanism from the corpus. */
export function deltaFromCorpus(dir, input) {
  const allowed = new Set(['since', 'lessons']);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) return { refusal: 'loop_invented_metric', deltaBytes: 0 };
  }
  if (input.since !== null && typeof input.since !== 'number') {
    return { refusal: 'loop_invented_metric', deltaBytes: 0 };
  }
  if (!Array.isArray(input.lessons)) return { refusal: 'loop_invented_metric', deltaBytes: 0 };

  const { records, unreadable } = readCorpus(dir);
  if (unreadable.length > 0) return { refusal: 'loop_unreadable', deltaBytes: 0 };

  const since = input.since;
  const newer = records.filter((r) => since === null || typeof r.timestamp === 'number' && r.timestamp > since);

  for (const lesson of input.lessons) {
    const cites = typeof lesson === 'object' && lesson !== null
      && typeof lesson.requirement === 'string' && lesson.requirement !== ''
      && typeof lesson.gate === 'string' && lesson.gate !== ''
      && typeof lesson.mechanism === 'string' && lesson.mechanism !== '';
    if (!cites) return { refusal: 'loop_unevidenced', deltaBytes: 0 };
  }

  const classes = rankClasses(newer);
  const ruleEvidence = new Set(classes.map((c) => c.rule));
  let lessonDefects = 0;
  const lessons = [];
  for (const lesson of input.lessons) {
    const entry = {
      rule: lesson.rule,
      requirement: lesson.requirement,
      gate: lesson.gate,
      mechanism: lesson.mechanism,
    };
    lessons.push(entry);
    if (typeof lesson.rule !== 'string' || !ruleEvidence.has(lesson.rule)) lessonDefects += 1;
  }

  const pendingVerdicts = newer
    .filter((r) => r.userVerdict === 'pending')
    .map((r) => (typeof r.briefId === 'string' ? r.briefId : r.archetype ?? 'unknown'))
    .toSorted();

  const perMechanism = {};
  const acceptance = { perArchetype: {}, perModel: {} };
  for (const record of newer) {
    if (record.kind === 'reveal' && typeof record.mechanism === 'string') {
      perMechanism[record.mechanism] = (perMechanism[record.mechanism] ?? 0) + 1;
    }
    if (record.kind !== 'generation') continue;
    const archetype = typeof record.archetype === 'string' ? record.archetype : 'unknown';
    const model = typeof record.model === 'string' ? record.model : 'unknown';
    const verdict = typeof record.userVerdict === 'string' ? record.userVerdict : 'pending';
    for (const [bucket, key] of [
      [acceptance.perArchetype, archetype],
      [acceptance.perModel, model],
    ]) {
      const row = (bucket[key] ??= { accepted: 0, refused: 0, pending: 0 });
      row[verdict] = (row[verdict] ?? 0) + 1;
    }
  }

  const deltaText = [
    '## corpus delta (mechanized fold)',
    `records since last delta: ${newer.length}${since === null ? ' (all)' : ''}`,
    `refusal classes: ${classes.map((c) => `${c.rule}:${c.count}`).join(', ') || 'none'}`,
    `pending verdicts (${pendingVerdicts.length}): ${pendingVerdicts.join(', ') || 'none'}`,
    `acceptance per archetype: ${JSON.stringify(acceptance.perArchetype)}`,
    `acceptance per model: ${JSON.stringify(acceptance.perModel)}`,
    `reveals per mechanism: ${JSON.stringify(perMechanism)}`,
    `lessons: ${lessons.length}, defects: ${lessonDefects}`,
    '',
  ].join('\n');

  return {
    ok: {
      classes,
      pendingVerdicts,
      perMechanism,
      acceptance,
      lessons,
      lessonDefects,
      deltaText,
    },
  };
}
