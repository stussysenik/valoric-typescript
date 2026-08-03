# Proposal: nav — screens, routes, and back, without a second state channel

> **Status:** proposal + spec. No code until the user approves.
> **Release:** v0.8.0 — "screens and routing".
> **Language:** TypeScript + Rust — T1 agreed.
> **Depends on:** `golem` closed and gate-green.

## Why

An app with one screen is a page. Every application in the corpus that is *not* representable today fails on the same missing organ: card details, feed item views, settings pages, and tabbed interfaces require routing across multiple screens. 

A menu whose items lead nowhere is a rendered claim with no act behind it, which is what CLAUDE.md §9 / Face Law forbids. To support full applications, the document must be able to define screens and transition between them.

The demo depends on it directly. Reshaping or refactoring a multi-screen application while preserving typed state is the core value proposition of our target-blind IR.

## The finding: no engine is needed, and almost no kernel

The premise that "a real motion/navigation router is a massive kernel change" is false. By treating navigation state as ordinary document data, we gain navigation and routing with minimal changes:

- **State folds through the ledger:** The current screen is represented as an ordinary cell (`path.at`). This means `state = fold(events)` already carries the screen state. Concurrent sync, playback, and clone need no new state fields or protocols.
- **Back is ⌘Z, already built:** Since navigation is written as a standard ledger edit (`set` event), undoing navigation is just stepping back in history. ⌘Z returns the user to the previous screen automatically, with zero navigation-specific undo code.
- **Dead links are refused statically:** Since the set action carries a literal value (e.g. `ASet` target or a specific index), grammar validation can check statically that the destination screen exists. An invalid route is a validation refusal at edit time, not a runtime crash or silent failure.

## What Changes

- **Router tag mapping:** We map `NScreen` to `tag: 7` in the layout vocabulary. 
- **Child screens:** The child nodes under a router (e.g., `router/0`, `router/1`) represent the screens. Their paths represent their identities.
- **The `at` cell:** A router carries a field `at` pointing to the active screen index (e.g., `0`, `1`). Changing this field changes the active screen.
- **Static routing validation:** `core/src/grammar.rs` gains rules to:
  - Refuse a router with zero child screens.
  - Refuse duplicate child screen configurations.
  - Refuse nested routers or a router placed inside an `NEach` repeater.
  - Refuse static navigation sets (`ASet` on `at`) targeting an invalid screen index.
- **Evaluation / Projection:**
  - `ts/canvas/render.ts` reads the active screen index from the router's `at` cell and projects/measures hitboxes only for the active screen. Offscreen child nodes are ignored during rendering and hit tests.
  - `ts/adapters/react/emit.ts` and `ts/adapters/flutter/emit.ts` emit distinct component files or views corresponding to each child screen, linking them via pages or conditional rendering.

## What This Change Does Not Do

- **No history stack:** A back button in a generated app must set the `at` cell explicitly. Replay/workbench back is handled by ⌘Z undo.
- **No nested routers:** Gated and refused by grammar validation.

## Open Questions for the User

1. **How to represent the active screen ID:** In an integer-only state (where fields map to `i64`), should the `at` cell hold the 0-indexed integer of the child screen, or should screen names be mapped via string-to-integer identifiers? Recommendation: use 0-indexed integers for simplicity and static safety.
2. **React Page Emission:** Should the React emitter produce multiple page files (e.g., `root_list.jsx`, `root_card.jsx`) or a single file with client-side React State? Recommendation: emit multiple pages to preserve the static site generation model of the emitter.
