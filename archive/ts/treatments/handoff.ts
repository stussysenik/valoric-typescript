//! ts/treatments/handoff.ts — the handoff packet seam (treatment-workbench
//! task 1.3). The packet is a PROJECTION: it derives the handoff artifact from
//! the current folded document (its log) and the treatment board. It never
//! becomes a second source of truth — the document is the only authority, and
//! the packet's `fingerprint` pins the exact log bytes it was derived from.

import { canonicalizeLog } from '../canvas/binding.ts';
import type { TreatmentBoard } from './phase.ts';

/** FNV-1a 64 — the relay/pack fingerprint method (ts/publish.ts). The packet
 *  pins the canonical log with it, so a handoff artifact can be verified
 *  against the document it came from. */
const FNV_OFFSET = 0xcbf2_9ce4_8422_2325n;
const FNV_PRIME = 0x0000_0100_0000_01b3n;

function fnv1a(bytes: Uint8Array): string {
  let hash = FNV_OFFSET;
  for (const byte of bytes) {
    hash = (hash ^ BigInt(byte)) * FNV_PRIME;
    hash &= (1n << 64n) - 1n;
  }
  return hash.toString();
}

export interface HandoffDecision {
  readonly id: string;
  readonly status: 'accepted' | 'rejected';
  readonly path: string | null;
}

export interface HandoffRefusal {
  readonly id: string;
  readonly rule: 'treatment_unresolved' | 'phase_blocked';
}

export interface HandoffPacket {
  readonly head: string;
  readonly fingerprint: string;
  readonly phase: string;
  readonly eventCount: number;
  readonly decisions: readonly HandoffDecision[];
  readonly openRefusals: readonly HandoffRefusal[];
  readonly notProven: readonly string[];
}

export interface HandoffInput {
  /** The document log (NDJSON) the packet is derived from. */
  readonly log: string;
  readonly board: TreatmentBoard;
}

/** Count newline-separated events in the log (the persisted event count). */
function eventCount(log: string): number {
  if (log.length === 0) return 0;
  let count = 0;
  for (let i = 0; i < log.length; i += 1) {
    if (log.charCodeAt(i) === 0x0a) count += 1;
  }
  return count;
}

/** Pure derivation: folded document + board → handoff packet. No mutation,
 *  no I/O, no second source of truth. */
export function buildHandoffPacket(input: HandoffInput): HandoffPacket {
  const canonical = canonicalizeLog(input.log);
  const bytes = new TextEncoder().encode(canonical);
  const decisions: HandoffDecision[] = [];
  const openRefusals: HandoffRefusal[] = [];

  for (const treatment of input.board.treatments) {
    if (treatment.status === 'accepted' || treatment.status === 'rejected') {
      decisions.push({
        id: treatment.id,
        status: treatment.status,
        path: treatment.path,
      });
    } else if (treatment.status === 'unresolved' || treatment.path === null) {
      openRefusals.push({ id: treatment.id, rule: 'treatment_unresolved' });
    }
  }

  const fingerprint = fnv1a(bytes);

  return {
    head: fingerprint,
    fingerprint,
    phase: input.board.phase,
    eventCount: eventCount(canonical),
    decisions,
    openRefusals,
    notProven: [
      'visual quality of the served surface is the user’s verdict (Face Law §9)',
      'responsive layout at 320/768/1440px is unmeasured here',
    ],
  };
}
