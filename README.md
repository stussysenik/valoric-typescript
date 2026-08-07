# Valoric

One typed document, edited three ways — by pointing at it (Figma), by wiring it
(Origami), and by describing motion over it (Framer). A model proposes edits and
the type system disposes of them. No export step between the verbs.

**The claim, stated so it can be falsified:** an edit made in any of the three
verbs is the same event on the same document, and the other two see it
immediately. If a feature needs a bridge, a sync, or an export to make that
true, it is not built. (CLAUDE.md §1)

## Status

- Latest release: see [releases](https://github.com/stussysenik/valoric-typescript/releases)
- Changelog: [CHANGELOG.md](./CHANGELOG.md)
- Proof: `verify.sh` runs the cumulative gate and prints what it did **not**
  prove. A green run is a bounded claim, never a blank check. (CLAUDE.md §5)

## Repo map

| Path | What it is |
|---|---|
| `core/` | Rust → WASM. Document core, grammar, event log, relay. One implementation, native + browser. |
| `ts/` | TypeScript (strict). Surface, canvas, editors, adapters (react, svelte, vue, flutter), persist, relay client. |
| `server/` | Rust edge (axum). Relay and cache — never the source of truth. |
| `apps/` | Rung demos and the launch journey — emitted, built, gate-tested. |
| `tasks/` | Factory protocol: sessions, provisioning, launch loop. |
| `DOCS/` | Decisions, factory, format, strategy. `CLAUDE.md` is the law; `DOCS/FACTORY.md` is how it executes. |
| `openspec/changes/` | Every change is a spec first. A change without a spec directory does not exist. |

## Prerequisites

- Node ≥ 20.8 (this tree runs 26), pnpm (pinned: `pnpm@11.5.1`)
- Rust stable with `wasm32-unknown-unknown` target and `wasm-pack`
- Flutter is optional — without it the gate prints `flutter build NOT PROVEN`

## Getting started

```sh
pnpm install          # installs deps and arms the commit-msg hook (husky)
bash verify.sh        # the cumulative gate — exit 0 is a bounded PASS
pnpm check            # oxlint + tsc --noEmit, fast inner loop
pnpm dev              # vite surface on :5175
pnpm tauri            # desktop shell
```

## Gates, not sentences

`verify.sh` is the law at runtime: TypeScript leg (oxlint, tsc, ~40 test
files), Rust leg (clippy `-D warnings`, cargo test, wasm32 cross-leg pinned
hash), the face (build pkg-web, serve vite, stop — the visual verdict is the
user's, CLAUDE.md §9). A gate that only passes because a sentence exists is a
defective gate. Green gates print their `NOT PROVEN` list.

## Development flow

- **Trunk-based on `main`.** No long-lived branches. `main` is always
  gate-green.
- **One issue, one worktree, one PR.** Spin up a linked worktree per issue;
  see [CONTRIBUTING.md](./CONTRIBUTING.md).
- **Conventional commits**, enforced by commitlint at commit time:
  `feat:` and `fix:` are release-bearing; `docs:`, `chore:`, `refactor:`,
  `test:`, `ci:`, `build:` are not.
- **Releases are derived, not authored.** semantic-release reads the commits
  on `main`, bumps the version, writes `CHANGELOG.md`, and publishes a GitHub
  Release. Nothing manual.

## The law

`CLAUDE.md` is what must be true. `DOCS/FACTORY.md` is how it gets executed and
verified. Where they disagree, the law wins and the factory is the bug.
