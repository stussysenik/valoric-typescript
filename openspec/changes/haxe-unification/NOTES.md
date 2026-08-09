# Haxe Unification — cohort record (1.1 + 1.2)

2026-08-08 → 2026-08-09, sibling `valoric-typescript`. The cohort's slice of the
one-product unification: prove the Haxe authority tree is feasible to unify with,
then lock the ownership map and the history-preservation rule on disk. 1.3–1.5
remain open.

## 1.1 Feasibility inventory (verified)

The Haxe authority (`~/Desktop/valoric`, pinned as `sibling/valoric` at `a9865f2`
— valoric's pushed `origin/main`) was inventoried: GUI entry (`ui/Main.hx`), shell
(`ui/Shell.hx`), native host (`mac/run.sh`, `mac/Host.m`), resources, tokens,
kernel seams, build command (`./v`), current gates. Gate: file-existence probe,
exit 0.

## 1.2 Ownership map + preserved history (verified)

`specs/product/spec.md` carries the source-to-destination map and the history rule.
Each subsystem names where it lives today, where it lands, who owns it, and the
gate that proves it.

| Subsystem | Source (today) | Destination | Owner | Gate |
|---|---|---|---|---|
| Haxe GUI | `sibling/valoric/ui/` | `gui/` | GUI layer | `sibling/valoric/mac/verify_mac.sh` |
| Native host | `sibling/valoric/mac/{run.sh,Host.m}` | `gui/mac/` | GUI layer | `verify_mac.sh` (shipped artifact) |
| Rust kernel | `core/` | `core/` | Kernel layer | `cargo test -p valoric-core` + clippy |
| TypeScript adapters | `ts/` | `ts/` | Adapters layer | `pnpm check` |
| Inertia output | kernel + adapter emit | `dist/` | Kernel + Adapters | determinism fingerprint (native == wasm32) |

History preservation: the Haxe GUI enters the unified repo by **subtree merge from
the pinned `sibling/valoric` snapshot** — the gitlink IS the source commit; any
file moved without history records its source commit in the migration packet. The
live `~/Desktop/valoric` remains the authority until the native slice (1.3) is
proven. Gates now probe a versioned snapshot; a fresh clone of `valoric-typescript`
carries the working parts.

## Already complete in the authority (nothing to copy)

The full factory lives in `~/Desktop/valoric`: the law (CLAUDE.md), FACTORY.md,
DECISIONS.md, 49 openspec changes, the swarm, the 112-leg gate, the night loop.
This repo's job is the surface + the migration, never a second factory.

## Open

- **1.3** Native vertical slice: Haxe surface opens the shared document, renders one
  component, accepts one typed edit, refuses an invalid edit before append.
- **1.4** Command + locator contract: Cmd+K, stable component paths, CLI names,
  named refusals across native and web seams.
- **1.5** Direct-creation benchmark + user review packet.
- **Direction question (user-held, 2026-08-09):** the user raised whether the common
  shareable core should be Haxe rather than the T13 Rust/TS split. Open, not decided;
  closes only by user promotion. Recorded so the next session reads it from disk,
  never re-derives it.
