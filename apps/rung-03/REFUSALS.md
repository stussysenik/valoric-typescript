# rung-03 REFUSALS — named, never guessed

The falsifiable claim: **a play or a playhead drag in the running emitted app is
document motion — typed ops journaled through the closed seam, folded into the
same state, read back by the same eased evaluation the core uses, undone by the
same undo, replayed by the same reload.** The timeline in the app is a read of
the document, never a second model (openspec/changes/rung-03/specs/roundtrip
§1–§4).

A refusal is a name, a path, and zero bytes. The refusal is shown before the
append; the log is never touched (CLAUDE.md §11).

| Construct | Refusal | Where it fires |
|---|---|---|
| Curve outside 0..=3 | `invalid_motion_curve` | the seam's gate (ts/motion/index.ts, core grammar) |
| `at < 0` | `invalid_motion_at` | the seam's gate; also a negative playhead drag (apps/rung-03/runtime.ts) |
| `duration <= 0` | `invalid_motion_duration` | the seam's gate |
| Clock write without `kind: 3` | `missing_kind` | T23 boot law — a refused replay boots the valid prefix and never kills the boot; the gate refuses the kind-less write before append |
| A motion targeting a missing node | `orphan_motion` | the seam's gate |
| A patch that changes nothing | not an op | `updateMotionOp` returns null — nothing journals (the duplicate_wire lesson) |
| Any wire construct in the hero | `rung03_unwired` | the hero is motion-only; no wire node exists in the document |
| Unregistered emit target | `unregistered_source` | registry law, unchanged |

## What this rung does NOT prove

- No server, no import, no wire verb — rungs 04 and 07+.
- The face: served and mechanically probed (Play → drag → journal → undo →
  reload, all reported as evidence); the visual verdict stays the user's —
  no visual gate is ever self-certified (CLAUDE.md §5, §9).
- Browser drag journaling beyond the synthetic-pointer session recorded in the
  gate leg is NOT PROVEN — a human's pointer on a real trackpad is a REVIEW act.
- The emitter itself is rung-02's surface: this rung only pins that the
  emitted hero carries `data-motion` deterministically and reads what the
  document holds (spec §3 — the emit may not invent a timeline).
