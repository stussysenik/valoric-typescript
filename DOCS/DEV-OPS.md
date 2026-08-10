# DEV-OPS — the machine stays the user's machine

Status: active, 2026-08-08. The incidents this file exists to prevent, the
mechanical guard that prevents them, and the policy that makes the guard
enough. The law is `CLAUDE.md`; this is operating discipline, not product law.

## 1. The stale-session guard — `tasks/stale-sessions.sh`

**The claim:** no opencode session pointed at this repo outlives its slice by
hours. A session that finished its work exits; a session that did not exit is
stale and a sweeper removes it — never silently, always visibly.

**The incident (2026-08-08, this file's reason to exist):** 23 opencode
sessions from one 23:12 dispatch were still alive 18.5 hours later at 2–6%
CPU — hung (blocked MCP calls, parked TUI state), holding the tree, burning
the machine. The user discovered them only because the machine felt slow.
Sessions had stop-and-checkpoint instructions; nothing enforced exit.

**The guard:**

- `pnpm devops:stale` — report only: list opencode sessions on this repo
  older than 180m, with elapsed and CPU. Exit 1 if any are found.
- `pnpm devops:stale:kill` — same list, then TERM → KILL after 5s grace.
  A killed session resumes from its checkpoint (the 150k-cap protocol is
  designed for exactly this: stop-and-checkpoint always).
- `tasks/stale-sessions.sh --age-min N` — threshold override.
- Safety rails, by construction: never touches the calling session's own
  process chain (ancestor walk), never touches non-opencode processes, and
  report-only is the default — killing requires `--kill`.

**Wiring:** `night.sh` sweeps stale sessions before its loop starts
(report-only unless `NIGHT_STALE_KILL=1`, threshold `NIGHT_STALE_MIN`,
default 240m). The night run's own `opencode run` children are excluded by
the ancestor walk. **A manual sweep is always safe**: the report lists exact
PIDs and elapsed before anything is terminated.

## 2. The policy — sessions exit clean

- A session that closes its slice exits committed (one phase, one commit, stop —
  `DOCS/EXECUTION-STYLE.md` move 6, T45). It does not park itself in a TUI.
- The **session guard** (`tasks/session-guard.sh`) is the mechanical boundary
  enforcer: it guarantees every session starts on a probed, settled tree and
  ends with its bytes committed or parked to a branch. Agents call it — they
  do not hand-roll `git status` interpretation. §3.5 of `GIT-PROTOCOL.md`.
- The **stale-session guard** (`tasks/stale-sessions.sh`) is the lifetime
  enforcer: sessions that outlive their slice by hours are swept. The two
  guards compose — the session guard handles bytes, the stale guard handles
  processes.
- Headless runs (`night.sh`, dispatches) are the launcher's children: the
  launcher owns their lifetime (wall caps already exist in `night.sh`).
- Interactive sessions (a terminal or VS Code) are never swept by default:
  the 180m default threshold and report-only default put the human between
  the report and the kill. Sweeping an interactive session is a decision
  made on the report, never a background reflex.

## 3. What this file does not claim

- Killing a session mid-slice does not roll it back: the slice's uncommitted
  bytes stay in the tree. The **session guard** handles this — at the next
  session's entry it auto-commits green leftovers or parks red ones. Nothing
  is silently absorbed.
- The stale guard cannot distinguish a session that is working slowly from one
  that is hung — CPU state is printed, not judged. The threshold is time,
  not progress. When it kills a session, the session guard resolves the bytes.
- Both guards are local discipline. The remote, the user's verdicts, and the
  face remain the user's acts (`CLAUDE.md` §7, §9).
