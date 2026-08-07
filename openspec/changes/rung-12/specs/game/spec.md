# Spec: rung-12 game lane, Haxe emit

The falsifiable claim (proposal, APP-LADDER rung 12): **a document that
describes a game scene folds to grammar-valid state, emits Haxe, and runs —
input in the running game journals events, and replaying the log reproduces
the same state.** The ladder's gate line is the contract: "emitted game
runs; events drive state; refusal list named (T24 contract)."

## ADDED Requirements

### Requirement: the game document is ordinary document data

A blank log SHALL fold, when the rung's document builds, to a state that
passes the grammar gate and reads as one root (`rung12`) and a small game
scene expressed over what already exists — boxes, exprs, the `expr/clock`
node, motion tokens (the closed easing set). No sprite, physics, audio, or
scene node SHALL exist in the document: a kind that only a game needs SHALL
be refused by name (`game_only_kind`). The scene SHALL be ordinary document
data: the same verbs a point-verb edit uses, one gesture,
mark_open..mark_close. Physics in the document SHALL be refused: motion
stays the closed easing set; a physics engine is a surface runtime, never a
document law (`rung12_physics`). The game loop's clock SHALL advance from
the document's `expr/clock` tokens — the same clock the face plays: one
clock law, every surface reads it (proposal open question 3, confidence
0.8).

#### Scenario: the game scene folds grammar-valid

- GIVEN a blank log
- WHEN the rung's document builds
- THEN the folded state passes the grammar gate
- AND it reads as one root and a small game scene over boxes, exprs, the clock node, and motion tokens

#### Scenario: a game-only kind is refused

- GIVEN a node kind that only a game needs — sprite, physics, audio, scene
- WHEN the document folds
- THEN the kind is refused `game_only_kind` by name
- AND zero bytes change

### Requirement: the emitter is a target-blind TS adapter

A game-scene state SHALL emit, when the emitter runs, deterministic Haxe
files (identical state → identical bytes), as a TS-side adapter beside
react and flutter. The emitter SHALL be target-blind code: `core/src` and
`core/tests` never spell haxe/lua/openfl (the IR checkpoint's absence-grep
law, unchanged). Haxe import SHALL be refused: the sibling repo is
read-only from here (T2); this rung emits, it never parses Haxe sources
(`rung12_haxe_import`). The event format SHALL stay v0.1.0
(`DOCS/FORMAT.md`) and the core SHALL stay TypeScript + Rust (T1) — Haxe is
an emit target only, by contract (T24).

#### Scenario: deterministic Haxe emit

- GIVEN a game-scene state
- WHEN the emitter runs twice
- THEN it produces identical Haxe files
- AND `core/src` and `core/tests` never spell haxe/lua/openfl

#### Scenario: Haxe import is refused

- GIVEN a Haxe source
- WHEN an import is attempted
- THEN the import is refused `rung12_haxe_import` by name
- AND zero bytes change — the rung emits, it never parses Haxe

### Requirement: the running game journals through the standard writer

Input in the emitted game SHALL journal events through the standard writer
— so undo and replay hold inside the game (proposal open question 2,
confidence 0.9) — and replaying the log SHALL reproduce the same folded
state the game is running. The runtime that proves "runs" SHALL be OpenFL
on HTML5 — browser-probe-able, the same evidence path as rungs 01–08
(proposal open question 1, confidence 0.8); the Haxe → Lua target SHALL be
named `NOT BUILT` and said so. The served game's events SHALL be a read of
the standard log: no second model of the document in the game runtime.

#### Scenario: the game journals and replays

- GIVEN the emitted game running
- WHEN input occurs in the game
- THEN it journals events through the standard writer
- AND replaying the log reproduces the same folded state the game is running
- AND the game runtime holds no second model of the document

### Requirement: refusals are named, never guessed

Every refused act SHALL append zero bytes and SHALL name the construct; the
document SHALL stay valid and replayable. The refusal table SHALL be fixed,
not guessed:

| Construct | Refusal |
|---|---|
| A node kind that only a game needs (sprite, physics, audio, scene) | `game_only_kind` |
| Physics in the document (motion stays the closed easing set) | `rung12_physics` |
| Haxe source import (the sibling repo is read-only, T2) | `rung12_haxe_import` |
| A game that must add a node kind (the boundary is lost) | `rung12_schema_edit` |
| An emitted game holding a second document model | `rung12_second_model` |
| Unregistered emit target | `unregistered_source` (registry law) |

#### Scenario: a refused act is named and byte-neutral

- GIVEN a refused act
- THEN the refusal names the construct
- AND zero bytes are appended
- AND the document stays valid and replayable

### Requirement: the round trip closes as the gate

The round trip SHALL close on its gate list: (1) the game scene document
folds to a grammar-valid state; (2) the emitter produces deterministic Haxe
files from it (twice, byte-identical); (3) the emitted game runs, input
journals events through the standard writer, and replay reproduces the same
folded state; (4) each refusal in the list is enforced by name and
byte-neutral; (5) the target-blindness absence grep holds — no
haxe/lua/openfl in `core/src` or `core/tests`; (6) a reload replays
byte-identically and boots clean (T23).

#### Scenario: the gate list holds

- GIVEN a game scene document
- WHEN the round trip runs start to finish
- THEN every gate item passes in order
- AND the refusal, target-blindness, and replay laws hold throughout

### Requirement: out-of-scope surfaces are named, not built

The rung SHALL refuse Unreal (VISION-A4 names "Haxe → Lua/Unreal"; the
ladder — the locked spec set — names "Haxe → Lua/OpenFL runnable"; the
ladder wins), SHALL refuse Haxe import, SHALL refuse physics engines, and
SHALL refuse any document schema extension for games.

#### Scenario: the ladder wins over the vision

- GIVEN the "Haxe → Lua/Unreal" naming in VISION-A4
- WHEN the rung's target set is fixed
- THEN the ladder's "Haxe → Lua/OpenFL runnable" naming governs
- AND Unreal, Haxe import, physics engines, and schema extensions are named `NOT BUILT`
