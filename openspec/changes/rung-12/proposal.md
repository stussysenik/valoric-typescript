# Proposal: rung-12 — game lane: Haxe emit, the last rung

> **Status:** proposed 2026-08-07.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — November: "Rungs 09–12 firsts".
> **Language:** the emitter is TypeScript — T1 agreed. Haxe is an emit target only,
> by contract — T24 (proposed): auxiliary surfaces pick their stack, they never
> define the document.
> **Depends on:** emit-react (closed), emit-flutter (closed), golem (closed),
> T24 contract, the ladder's round-trip method.

## Why

The ladder's hardest rung, and its last. The falsifiable claim: **a document that
describes a game scene folds to grammar-valid state, emits Haxe, and runs — input
in the running game journals events, and replaying the log reproduces the same
state.** This is the IR claim (`CLAUDE.md` §1) carried to a target that is not a
web page: if the document survives a game loop — input, motion, clock — it
survives anything the studio builds on the surface.

The sibling repo (`~/Desktop/valoric`) is Haxe — the kernel authority's own
language becomes our third emit target. The boundary holds regardless: the
emitter is a TS-side adapter beside react and flutter; `core/src` never spells
haxe/lua/openfl (target blindness, the IR checkpoint's law). Games are a T24
auxiliary surface: they read emitted artifacts and speak the documented log;
they never define the document. A game that must add a node kind has lost the
boundary and is refused.

The ladder gate line is the contract: **"emitted game runs; events drive state;
refusal list named (T24 contract)."**

## The strongest objection

A game emit is the classic breadth trap dressed as the final rung: a
third target with a second runtime and no player. The only thing that
keeps this rung honest is the refusal list — no game-only node kind, no
physics in the document, no Haxe import — and the running-game proof:
input journals the standard events, replay reproduces the same state. If
the emit exists without that proof, it is a demo of a compiler, not a
rung.

## NOT PROVEN

This rung proves the scene folds, the emit is deterministic, and replay
holds under node. It does not prove the running game is fun, correct, or
worth a player's time, that OpenFL on HTML5 renders the scene as
intended, or the Haxe → Lua target — the last stays `NOT BUILT` and the
visual verdicts stay `NOT RUN: user review required`.

## What it refuses

The refusal list is written before the build, named, never guessed (ladder
Rules; T24):

- **Game node types.** No sprite, physics, audio, or scene node in the document.
  A game is expressed over what exists: boxes, exprs, clock, motion tokens. A
  kind that only a game needs is refused by name (`game_only_kind`) — the
  surface that demands a schema edit has lost the boundary (T24).
- **Physics in the document.** Motion stays the closed easing set (`expr/clock`,
  motion tokens). A physics engine is a surface runtime, never a document law.
- **Haxe in the core.** The event format stays v0.1.0 (`DOCS/FORMAT.md`); the
  core stays TypeScript + Rust (T1). The emitter is target-blind code, tested
  by the existing absence grep.
- **Haxe import.** Brownfield import is rung-04's method, and the sibling repo
  is read-only from here (T2). This rung emits; it never parses Haxe sources.
- **Unreal.** VISION-A4 names "Haxe → Lua/Unreal"; the ladder — the locked spec
  set — names "Haxe → Lua/OpenFL runnable". The ladder wins; Unreal is
  `NOT BUILT` and said so.

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-rung-12.ts` fails red before the
rung's code lands, then proves: the game scene document folds to a
grammar-valid state; the emitter produces deterministic Haxe files from it; the
emitted game runs and events drive state — input journals events through the
standard writer, and replay reproduces the same folded state; each refusal in
the list is enforced by name and byte-neutral.

The browser mount is not self-certified: the session serves the app and probes
it in a real browser, records the probe as evidence, and prints `NOT PROVEN`
where unproven (`CLAUDE.md` §5). The face verdict is the user's.

## Open questions

1. **Which runtime proves "runs"?** OpenFL → HTML5 (browser-probe-able, the
   same evidence path as rungs 01–08) vs Haxe → Lua (headless, deterministic,
   gate-able without a browser). Recommendation: OpenFL on HTML5 for the served
   face; the Lua target is named `NOT BUILT`. Confidence 0.8.
2. **Does running-game input journal document events?** The gate says "events
   drive state". Recommendation: yes — input journals through the standard
   writer, so undo and replay hold inside the game. Confidence 0.9.
3. **The game loop's clock.** Advance from document `expr/clock` tokens — the
   same clock the face plays. Recommendation: yes — one clock law, every
   surface reads it. Confidence 0.8.

## What closes it

1. `apps/rung-12/` ships as a real project: document events for a small game
   scene, emitted Haxe, host page, refusal list, gate leg.
2. `verify.sh` runs the rung leg and prints what it proved (PM-01 wires it).
3. The session's browser probe is recorded as evidence in `tasks/state.json`;
   the face verdict stays the user's.
4. The game-lane `NOT BUILT` line in `DOCS/VISION-A4.md` is struck with the
   gate, never with a sentence.
