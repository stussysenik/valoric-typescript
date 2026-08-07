# Contributing to Valoric

The house ideology, in one place. `CLAUDE.md` is the law; this file is the
habit.

## Trunk-based on main

- `main` is sacred and always gate-green (`verify.sh`).
- No long-lived branches, no feature branches parked in the main checkout.
- Every change lands as one merged PR from a linked worktree.

## One issue, one worktree, one PR

Work never happens in the main checkout. Each issue gets a linked worktree
branch, worked, gated, and merged:

```sh
# 1. The issue exists first — nothing load-bearing lives in chat (CLAUDE.md §8)
gh issue create --title "feat: ..." --body "The falsifiable claim..."

# 2. A worktree per issue, branch named <type>/<issue>-<slug>
git worktree add ../vr-<issue>-<slug> -b feat/<issue>-<slug>

# 3. Work in the worktree: red before green, gate, push, PR that closes the issue
cd ../vr-<issue>-<slug>
gh pr create --fill --title "feat(<slug>): ..." # "Closes #<issue>" in the body

# 4. After merge, prune
git worktree remove ../vr-<issue>-<slug>
git branch -D feat/<issue>-<slug>
```

Never build on the main checkout. `main` is for reads, verify, and release.

## Conventional commits (enforced)

commitlint enforces the format at commit time (husky `commit-msg` hook).
Types and their release meaning:

| Type | Release | Example |
|---|---|---|
| `feat` | minor | `feat(graph): typed connections journal as one gesture` |
| `fix` | patch | `fix(parse): torn tail refuses instead of panicking` |
| `BREAKING CHANGE` / `!` | major | `feat(core)!: v0.2.0 format freeze` |
| `docs`, `chore`, `refactor`, `test`, `ci`, `build` | none | `docs(README): worktree flow` |

A release is derived, never authored: semantic-release reads the commits on
`main` and emits the version, `CHANGELOG.md`, and a GitHub Release. `chore`
commits never release. `feat`/`fix` on `main` always do — one issue, one PR,
one release entry.

## Issues

- **Bug**: repro-first (issue template). The failing repro ships with the
  report; red before green.
- **Change**: spec-first. The OpenSpec directory
  (`openspec/changes/<name>/`) is the contract; the issue states the
  falsifiable claim and its derivation (CLAUDE.md §12).
- PRs close their issue with `Closes #n` — the release notes inherit the
  issue.

## Agents

- Agents never commit or stage in attended sessions. They leave the tree
  dirty and say what changed; committing is the user's act (CLAUDE.md §7).
- A claim a gate did not run is printed `NOT PROVEN` in the same breath
  (CLAUDE.md §11).
- One slice per session: failing repro, smallest fix, same repro green,
  cumulative gate, done.

## Releases

Every push to `main` runs `verify.sh`, then `semantic-release` (GitHub
Actions, `.github/workflows/release.yml`). Local equivalent:

```sh
pnpm release:dry   # what would release, without touching GitHub
pnpm release       # dry-run approved: create the release from this tree
```
