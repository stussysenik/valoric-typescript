# GIT PROTOCOL — phased changes, clean starts

Status: active, 2026-08-08. Decisions T38, T45 (user-promoted). The law is
`CLAUDE.md` §7 as amended; this file is the procedure. The habit stays in
`CONTRIBUTING.md`.

**The claim:** every agent commits its finished work automatically — a phase
that closes is committed when it closes, and a new agent starts a phase on a
clean tree. A commit is the boundary between agents, not a release event.
`main` stays gate-green by construction: nothing lands on it that is not
gate-proven.

## 1. Phase = commit boundary

A phase is a closed slice of an OpenSpec change — the tasks a lane closed with
their gates green, or a whole change when it closes. One phase, one commit, one
commit message.

A phase is committed only when **all** hold — and the commit is the closing
move of every agent's work (T45), not an option:

0. **The tree is probed, not assumed** (T47, `CLAUDE.md` §16):
   `tasks/night/settle-probe.sh` exits `0 SETTLED` or `3 CLEAN` at both the
   phase's start and its commit — the probe line names the window, and a
   phase that opens or closes under `LIVE_WRITER` yields instead.
1. The phase's own named gate(s) exit 0 (the `Verify:` line in `tasks.md`).
2. `pnpm check` exits 0 (oxlint + tsc at zero).
3. `git status` shows no tracked modifications outside the phase. If another
   lane's bytes are in flight, **yield**: commit nothing, report the collision
   (three-writer lesson). In-flight churn is never committed.
4. The commit's snapshot leaves the tree coherent: the phase's imports resolve,
   its tests are wired or honestly `NOT PROVEN`.

Change-closing commits also require the cumulative `./verify.sh` to exit 0 on
the gate-settled tree (probed-settled *and* no tracked mtime newer than the
phase's start). A phase commit inside a settled window may carry an honest
`NOT PROVEN` line naming what was not re-run.

## 2. The message

Conventional commits, enforced by commitlint (husky `commit-msg`):
`type(scope): what was worked`. Scope is the change or layer name the next
session can find (`core`, `relay`, `rung-12`, `media-factory`...). Subject ≤ 72
characters, lowercase after the colon.

Body — only when the subject is not enough: the falsifiable claim the commit
makes true, its derivation (CLAUDE.md §12), and `NOT PROVEN` lines beside green
claims. Mechanics and file lists are not content; the diff is the diff.

## 3. Clean start recipe — every agent, every phase

```sh
git fetch origin
git checkout main && git pull --ff-only
test -z "$(git status --porcelain)"   # clean, or STOP: the prior phase is uncommitted
pnpm install                            # if node_modules stale
pnpm check
```

If step `test -z` fails, the prior phase was never committed. Stop, do not
build on the dirt: commit the phase per §1 (gates green) or park it in a branch
and report. Untracked evidence never blocks a start — see §4.

## 4. What never gets committed

- Machine session evidence: `src-tauri/evidence-*`, `*.ndjson`, `*.baseline`
  (gitignored). Face/E2E screenshots in `tasks/*.png` follow the tracked
  precedent (motion-e2e-t0/t1) and ride the phase they document.
- `dist/`, `pkg/`, `target/`, `node_modules/` (gitignored).
- In-flight lane churn, refusals (they live in `REFUSALS.md` and the session
  log, not in commits), and user verdicts (the user's act).
- Nothing that a gate did not prove — a commit is a bounded claim.

## 5. Branching

Single-writer phases commit straight to `main` (in-order, one after another).
Multi-agent phases take the `CONTRIBUTING.md` worktree: branch
`<type>/<issue>-<slug>`, PR, merge, prune. Phase commits are the unit; the PR
is a transport, not a checkpoint.

## 6. Baseline

This tree's first client: the Aug 2–8 delta (90 tracked files, 84 untracked)
sits in one pile. It was split into the phase commits below, in dependency
order, each one gated. That split is the template for future phases — same
rule, same shape, every commit a clean start for the next agent.

## 7. Failure mode

A red gate in a phase means the phase is not closed: fix red-first in a new
slice, never in the same commit. A commit whose gate later goes red is
repaired by a follow-up `fix(scope):` commit, never rewritten history on
`main`.

## 8. Push policy — remote on review

Commits are local-first: `main` on this machine is the working truth, and the
tree is backed up by committing often, not by pushing often. The remote
receives work when the user reviews and asks, or through the night loop's
gate-green rail (user-approved 2026-08-08): `git push origin main` after
`./verify.sh` exit 0 on a settled, committed tree — one push per phase, never
force, `main` only. Any other push (feature branch, tag, `--all`, force) is
the user's act. An unpushed local lead is recorded in `tasks/state.json` and
`tasks/session.log`, never silently absorbed.
