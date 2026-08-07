//! apps/media-factory/fixture.ts — the generated-project round-trip fixture
//! (media-factory task 1). One frozen brief, its frozen generated contract
//! (the golem tape entry), one adversarial review op the grammar must refuse,
//! and the venue map the surface breadth gate checks. Everything the gate
//! asserts is data here — the runtime never invents a second model.

import type { Op } from '../../ts/index.ts';

/** The chat brief whose generation is the fixture's first step. */
export const GENERATION_BRIEF = 'a counter with one button that adds one';

/** A brief with no tape entry — the named refusal path. */
export const MISSING_BRIEF = 'a prompt that does not exist in the tape';

/** A typed review proposal the grammar refuses: an active wire whose target
 * field does not exist on the folded state. `orphan_wire`, named by the core
 * (core/src/grammar.rs validate_wires), zero bytes. */
export const INVALID_REVIEW_OP: Op = {
  id: 'review-adversarial',
  name: 'review',
  fwd: { 'wire:count.x->missing.x': { active: 1 } },
  inv: { 'wire:count.x->missing.x': { active: null } },
  from: 0,
  to: 0,
};

/** The media-factory venue map (DOCS/MEDIA-FACTORY.md §product shape). Venues
 * without a gated implementation are named NOT BUILT, never simulated — the
 * spec's surface-breadth law (specs/media-factory §4). */
export const VENUE_STAGES = [
  'ingest',
  'editorial',
  'graphics',
  'audio',
  'playout',
  'archive',
  'rights',
  'quality-control',
] as const;
