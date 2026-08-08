# rung 09 — the constraint-layout form: refusals (named, never guessed)

The falsifiable claim (openspec/changes/rung-09, specs/roundtrip/spec.md): **a
document declares constraints over its boxes — the closed set `eq`, `prop`,
`min`/`max` — as ordinary integer fields; every projection solves the same
layout deterministically (same document + same projection width = same solved
geometry, every time); a constraint outside the closed set, or a system with
no solution, is refused by name with zero bytes; the log carries constraint
events only — solved geometry is derived, never stored (T30).**

A refused act appends zero bytes and names the construct; the document stays
valid and replayable. The list below is the complete set this rung
recognizes; nothing else is refused by name.

| Construct | Refusal | Where it fires |
|---|---|---|
| A constraint kind outside the closed set (spring, …) | `rung09_constraint_kind` | `ts/layout/solver.ts` — a box field outside `tag/x/y/w/h/eq/prop/min/max`, or a box path whose index is not a canonical integer (`rung09/box/1abc`, `rung09/box/01` — refused, never conflated with a real box) |
| An animated constraint (motion stays the closed easing set) | `rung09_physics` | `ts/layout/solver.ts` — a `tween`/`curve` field on a box |
| Solved/resolved geometry journaled as events | `rung09_solved_geometry` | `ts/layout/solver.ts` — a declared `w` beside `eq`/`prop` |
| A projection with no solution (over-constrained system) | `rung09_layout_unsolvable` | `ts/layout/solver.ts` — an empty bound intersection |
| An under-determined system with no named default | `rung09_underdetermined` | `ts/layout/solver.ts` — a non-positive share or projection width |
| A constraint pointing at a missing box | `rung09_orphan_constraint` | `ts/layout/solver.ts` — an `eq` target no box has |
| A constraint chain with no geometric anchor | `rung09_constraint_on_constraint` | `ts/layout/solver.ts` — a cycle in the `eq` graph |
| Unregistered emit target | `unregistered_source` | registry law (ts/test-registry.ts) |

## The round trip (the gate list)

1. The constraint document folds grammar-valid; the closed set is pinned
   (`eq`/`prop` as ordinary integer fields).
2. The solve is deterministic: same document + same width -> same geometry
   twice, byte-identical.
3. Phone/tablet/desktop solve to different geometry from one document (T14).
4. A kind outside the closed set is refused by name and byte-neutral.
5. An unsolvable system is refused by name; the document still replays.
6. The log carries constraint events and no derived geometry (T30).
7. A reload replays byte-identically and boots clean (T23).
8. The emitted CSS is a projection of the solve, never a second layout
   definition.

## NOT PROVEN

- The visual verdict — the user's, per Face Law (§9).
- The browser E2E probe — the session's, recorded as evidence; what it could
  not assert stays NOT PROVEN.
- Any physics in the document — motion stays the closed easing set, refused.
