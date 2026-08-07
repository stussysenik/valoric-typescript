# rung 12 — the game lane: refusals (named, never guessed)

`apps/rung-12/` is the build lane (openspec/changes/rung-12, specs/game/spec.md).
A refused act appends zero bytes and names the construct; the document stays
valid and replayable.

| Construct | Refusal | Where it fires |
|---|---|---|
| A node kind only a game needs (sprite, physics, audio, scene, collider) | `game_only_kind` | `document.ts gateKinds` — a path whose kind segment is sprite/physics/audio/scene (anywhere), or a rung node carrying one of the closed-out field names |
| Physics in the document (motion stays the closed easing set) | `rung12_physics` | `document.ts gateKinds` — an active rung motion with a curve outside 0..3 |
| Haxe source import (the sibling repo is read-only, T2) | `rung12_haxe_import` | `runtime.ts importHaxe` — always refused, zero bytes |
| A game that must add a node kind (the boundary is lost) | `rung12_schema_edit` | `runtime.ts journalInput` — a write outside `rung12/**`, `motion:rung12/**`, or `expr/clock` |
| An emitted game holding a second document model | `rung12_second_model` | by construction — the emitted Haxe and host never fold; the only fold on the page is the core's |
| Unregistered emit target | `unregistered_source` | registry law (ts/test-registry.ts) — the haxe adapter ships unregistered beside react/flutter; the pinned implemented set is unchanged |

## The round trip (the gate list)

1. The game scene document folds to a grammar-valid state.
2. The emitter produces deterministic Haxe files (twice, byte-identical).
3. The emitted game runs — input journals through the standard writer and
   replay reproduces the folded state. `NOT PROVEN`: OpenFL-on-HTML5 needs the
   openfl/lime toolchain (absent); the mechanical haxe -> js compile proves the
   emitted code is valid Haxe when a toolchain is present. The running-game
   verdict is the user's (law §9).
4. Every refusal is enforced by name and byte-neutral.
5. The target-blindness absence grep holds — no word-bounded haxe/lua/openfl
   in `core/src` or `core/tests` (proven by `leg.sh` and ts/test-registry.ts).
6. A reload replays byte-identically and boots clean (T23).

## NOT BUILT (named, said so)

- Haxe -> Lua target (ladder: Haxe -> Lua/OpenFL runnable; Lua is NOT BUILT).
- Unreal emit (VISION-A4 names Haxe -> Lua/Unreal; the ladder wins).
- Physics engines — motion stays the closed easing set.
- Any document schema extension for games — the scene is ordinary document
  data over boxes, exprs, the clock node, and motion tokens.
