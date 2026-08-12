# ts/treatments/ — the responsive workbench (car-part: studio)

OWNS:
The treatment workbench: the responsive layout decision, the treatment board state
machine, and the handoff packet projection. `responsive.ts` owns the pure
responsive seam (`responsiveLayout(width)`, `NARROW_BP=768`,
`LayoutRule = 'stacked'|'side-by-side'`, `ResponsiveLayout`) — a viewport width
maps to a layout decision; inspector + action are always reachable, silent clipping
is unrepresentable. `phase.ts` owns the board (`createTreatmentBoard`,
`selectTreatment`, `setTreatmentStatus`, `advancePhase`,
`TREATMENT_PHASES = frame/explore/resolve/handoff`, `Treatment`, `TreatmentBoard`,
`BoardRefusal`, `BoardResult`) with named refusals `treatment_unknown` /
`treatment_unresolved` / `phase_blocked`. `handoff.ts` owns the handoff packet seam
(`buildHandoffPacket`, `HandoffPacket`, `HandoffInput`, `HandoffDecision`,
`HandoffRefusal`) — a pure projection of folded document + board, FNV-1a-64
fingerprint pinning the canonical log, never a second source of truth.

REFUSES:
- Will not clip the inspector or primary action silently — unreachable is
  unrepresentable.
- Will not accept a treatment that carries no IR path (`treatment_unresolved`).
- Will not advance past `explore` while a treatment is unresolved
  (`phase_blocked`).
- Will not guess a malformed tree — refusals are named, byte-neutral (a refused
  projection changes zero bytes).
- Will not let the handoff packet become a second source of truth — the document
  is the only authority.

INTERFACE:
From `ts/treatments/responsive.ts`: `responsiveLayout`, `NARROW_BP`, `LayoutRule`,
`ResponsiveLayout`. From `ts/treatments/phase.ts`: `advancePhase`,
`createTreatmentBoard`, `selectTreatment`, `setTreatmentStatus`, `Treatment`,
`TreatmentBoard`, `TreatmentPhase`, `TreatmentStatus`, `BoardRefusal`, `BoardResult`.
From `ts/treatments/handoff.ts`: `buildHandoffPacket`, `HandoffPacket`,
`HandoffInput`, `HandoffDecision`, `HandoffRefusal`. The shell renders these
through `ts/workspace/representations.ts` (`phaseRailView`, `treatmentBoardView`,
`handoffView`); the phase rail/board dispatch intents back into `phase.ts`.

DONE-LIST:
Mechanically proven, with gates:
- `node --experimental-strip-types --test ts/treatments/test-phase.ts` — board
  creation in `frame`, immutable select, unknown-treatment refusal, `explore`
  phase-block, ordered phase navigation, accept-without-path refusal.
- `node --experimental-strip-types --test ts/treatments/test-handoff.ts` —
  fingerprint pinning to canonical log bytes, accepted/open-refusal listing,
  packet-is-projection (no second source of truth), explicit `NOT PROVEN` claims.
- `node --experimental-strip-types --test ts/treatments/test-responsive.ts` — every
  spec breakpoint (320/768/1440) yields a named, reachable layout; narrow `stacked`
  vs wide `side-by-side`; `NARROW_BP` seam; pure function of width (byte-neutral).
