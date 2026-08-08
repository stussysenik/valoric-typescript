//! Lane: planning-policy (openspec/changes/agentic-loop/, batch 2). The
//! `next[]` ordering is derived from the lessons delta — refusal class
//! firing most first, NOT PROVEN chain blocker second, worst gate trend
//! third, then the remainder — every entry citing its corpus evidence
//! (`planning_uncited` otherwise), an ordering that is not a delta fold
//! refuses (`planning_untasted`), and a proposal that would write the
//! register refuses (`planning_mutation`). This module never writes:
//! the `state.json` fold is the durable register's act, after the user
//! confirms; until then the proposal prints `proposed`.

function isDelta(delta) {
  return delta !== null && typeof delta === 'object'
    && Array.isArray(delta.classes)
    && Array.isArray(delta.pendingVerdicts)
    && typeof delta.perMechanism === 'object'
    && typeof delta.acceptance === 'object'
    && typeof delta.deltaText === 'string';
}

/** Worst trend: the archetype row with the fewest accepted against its
 * refused+pending — raw counts only, ties broken by name. */
function worstTrend(delta) {
  const rows = Object.entries(delta.acceptance.perArchetype ?? {});
  if (rows.length === 0) return null;
  const scored = rows
    .map(([archetype, v]) => Object.assign({ archetype }, v))
    .toSorted((a, b) => {
      const ra = a.refused + a.pending - a.accepted;
      const rb = b.refused + b.pending - b.accepted;
      return (rb - ra) || (a.archetype < b.archetype ? -1 : a.archetype > b.archetype ? 1 : 0);
    });
  const worst = scored[0];
  const deficit = worst.refused + worst.pending - worst.accepted;
  if (deficit <= 0) return null;
  return {
    slice: `${worst.archetype} gate trend`,
    evidence: `acceptance ${worst.archetype}: accepted ${worst.accepted} / refused ${worst.refused} / pending ${worst.pending}`,
    mechanism: 'gate',
  };
}

/** The evidence-driven proposal. The delta comes from tasks/lessons.mjs;
 * chain blockers are the NOT PROVEN items the caller reads from the
 * ROADMAP release gates. Nothing here writes. */
export function proposeOrdering(input) {
  for (const key of Object.keys(input)) {
    if (key !== 'delta' && key !== 'chain') return { refusal: 'planning_mutation', bytesProduced: 0 };
  }
  if (!isDelta(input.delta)) return { refusal: 'planning_untasted', bytesProduced: 0 };
  if (!Array.isArray(input.chain)) return { refusal: 'planning_untasted', bytesProduced: 0 };

  for (const blocker of input.chain) {
    const cites = typeof blocker === 'object' && blocker !== null
      && typeof blocker.item === 'string' && blocker.item !== ''
      && typeof blocker.gate === 'string' && blocker.gate !== '';
    if (!cites) return { refusal: 'planning_uncited', bytesProduced: 0 };
  }

  const ordering = [];
  for (const c of input.delta.classes) {
    ordering.push({
      slice: c.rule,
      evidence: `refusal ${c.rule} x${c.count}`,
      mechanism: 'gate',
    });
  }
  for (const blocker of input.chain) {
    ordering.push({
      slice: blocker.item,
      evidence: `NOT PROVEN ${blocker.gate}`,
      mechanism: 'spec-requirement',
    });
  }
  const trend = worstTrend(input.delta);
  if (trend !== null) ordering.push(trend);

  const text = [
    'proposal (status: proposed)',
    ...ordering.map((e, i) => `${i + 1}. ${e.slice} — ${e.evidence} [${e.mechanism}]`),
    'the register folds this only after the user confirms',
    '',
  ].join('\n');

  return { ok: { status: 'proposed', ordering, text } };
}
