# SWARM PROTOCOL — the law of the parallel factory

`CLAUDE.md` and `DOCS/FACTORY.md` stay the law and the mechanism. This file governs
only how 12 sessions share one tree. Where this file is silent, the law wins. The
falsifiable claim: **12 sessions can build one tree in parallel without stepping on
each other, each bounded by a hard 150k-token session cap, enforced by construction.**

## 1. The launch phrase

The user says: **"continue working on the product, you're agent X"** (X = 01..12).
That is a complete directive. The session then:

1. Reads `tasks/swarm/BOOTSTRAP.md` once (the standing rules, this file is its source).
2. Reads its dossier `tasks/swarm/agents/agent-X.md` (mission, owned paths, deps, first
   slice).
3. Reads its budget `tasks/swarm/budget/agent-X.json` (the ledger; see §2).
4. Reads the change docs its dossier names. Nothing else. **The tree is not yours to
   browse** — every file outside your dossier's paths is another lane's or a shared
   surface you are not entitled to read into context.
5. Probes the tree (`CLAUDE.md` §16, T47): `tasks/night/settle-probe.sh`. On
   `LIVE_WRITER` the session yields without starting — a lane never starts
   on a moving tree. The probe line opens the session's checkpoint, and the
   same probe closes it: a slice that closes under `LIVE_WRITER` claims no
   settled-tree gate and reports the collision.

## 2. The 150k hard cap — by construction, not by hope

The cap is 150,000 tokens per session and it is **enforced by the session shape**, not
by a meter:

- **Bounded reads:** a session's read surface is its dossier + budget + its own change
  docs + its owned paths. That is a few thousand tokens, not a codebase.
- **One slice per session:** exactly one unchecked task from your lane's tasks.md (or
  one ≤100 LOC unit where the lane has no tasks yet). Red-first, per the law.
- **Stop, always:** when the slice is closed (gate green) or refused (named, zero
  bytes), the session appends its checkpoint to its budget file, prints its report, and
  stops. It does not start a second slice, does not run `verify.sh`, does not "take a
  quick look at" anything.
- **The ledger is auditable:** every budget file carries `cap: 150000` and an append-
  only `sessions` array; `check-swarm.mjs` asserts both. A session that exceeds the
  shape has nowhere to hide — the PM lanes review ledgers, not apologies.
- **A killed session resumes, not restarts:** if your budget file's last entry has
  `open_slice: true`, the prior session died mid-slice. The next session may finish
  that slice only — checkpoint it closed — then stop. Fresh work waits for the next
  session.

A session that needs more than one slice for its task **decomposes**: the task is too
big, split it in the change's tasks.md (numbered subtasks, each with a gate), then
close one per session.

## 3. Ownership

- Write rights are exactly your dossier's `owned paths`. Everything else is read-only.
- The three shared files are tool-writes only: `tasks.md` ticks and `tasks/state.json`
  + `tasks/session.log` lines are written by `pnpm factory close <change> <task>` —
  never by hand.
- `verify.sh` is lane 26's file. A lane that wants a new leg delivers the leg script
  and a checkpoint note; PM-01 wires it. (Lane 20 works exactly this way.)
- `DOCS/DECISIONS.md` is proposal-only for every lane (T-number, dated, `proposed`).
  Promotion to `agreed` is the user's act, always.
- An **ownership note** is a checkpoint entry `{"type":"ownership","path":...,"why":...}`
  filed when a slice must touch a file it does not own. The slice stops after filing;
  PM-03 re-routes. Touching the file without the note is the swarm's one cardinal sin —
  a refusal is named and zero bytes are written.

## 4. Checkpoints

Every session ends by appending to its budget file:

```json
{"date":"2026-08-07","slice":"<task or unit>","result":"PASS|REFUSED|PARTIAL",
 "gate":"<the exact gate that ran, or none>","est_tokens":"LOW|MED|HIGH",
 "open_slice":false,"note":"<one honest line; an ownership note if it applies>"}
```

- `est_tokens`: LOW < 30k, MED 30–75k, HIGH 75–150k. HIGH means the session ran long;
  if a slice needs HIGH it was probably too big — say so in `note`.
- `result: REFUSED` = a named refusal, zero bytes, and the refusal name in `note`.
- `result: PARTIAL` = the session ran out of shape (near-cap or killed); `open_slice`
  must be `true` so the next session resumes exactly there.

## 5. Gates

- Every lane closes its task with **its own gate**, run in its own owned paths. `tsc`,
  `oxlint`, `cargo`, `wasm` suites are cumulative and owned by PM-01 — a lane runs them
  only through the specific test its task names.
- Nothing is self-certified. A green lane gate beside an honest `NOT PROVEN` line is
  worth more than a green gate that implies more than it tested. (Law §5.)
- Default verification is headless and deterministic: unit tests, pure integration
  tests, type checks, lint, replay, and byte comparisons. No agent opens a GUI,
  invokes Chrome DevTools MCP, serves a page for inspection, captures screenshots, or
  performs a visual/browser walkthrough unless the user explicitly requests it.
- Visual quality remains the user's judgment (law §9), but it is a deferred review
  boundary, not an agent task gate.

## 6. The PM lanes (09, 10, 11)

- **PM-01 (09):** the cumulative gate. Runs `verify.sh`, fixes the gate file, prints
  what it did not prove. The only lane that owns `verify.sh`.
- **PM-02 (10):** the register. On a schedule (daily, or when 5+ checkpoints are open),
  folds lane checkpoints into `tasks/state.json` (next/parked/not_proven), appends
  `tasks/session.log` lines, keeps `SESSION.md` current. It never closes tasks it did
  not do and never promotes decisions.
- **PM-03 (11):** the dispatcher. Watches checkpoints, routes refused or blocked slices
  to the lane that can take them, adjudicates ownership notes, keeps the board honest.

## 7. What a lane never does

Never commits or stages in-flight churn; a slice whose gates exit 0 on a settled
tree is committed by the lane before the checkpoint (T45 — the commit is the
agent's act; see `DOCS/GIT-PROTOCOL.md`). Never promotes a
decision. Never edits another lane's files. Never starts a second slice. Never claims
the user's verdicts. Never opens a GUI, calls browser/MCP tooling, or performs visual
verification without an explicit user request. Never reads the sibling Haxe repo for
anything but scholarship (lane 12), and never edits it — it is read-only from here.

## 8. The report

The session's final words are one block: what it proved (gate line), what it did not
prove, what it touched (paths), and what it refused (names). Print it, checkpoint it,
stop.
