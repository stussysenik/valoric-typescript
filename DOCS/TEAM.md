# TEAM — the skill contract, made mechanical

Status: active, 2026-08-08. The factory is staffed like a studio, not like a
pipeline. Every real-life team role maps to a factory role, a set of skills
(the procedures), and a gate (the mechanical half). A skill that has no gate
is decoration; a gate that has no skill is a ritual.

**The falsifiable claim:** every role in the table below can be filled by an
agent, and every role's skill set is enforced by a script that exits non-zero,
not by a sentence. `tasks/check-team.mjs` proves the mapping holds.

## Why the team

The moat is velocity, and velocity at studio scale is staffing. A real studio
does not have one person doing everything; it has a design lead, a staff
engineer, a reviewer, a QA, a producer. This repo can now staff that team
24/7: the swarm lanes are the agents, the skills are their procedures, and the
gates are their accountability. "90% of design and building is square building"
is the honest market read — most work is mechanical, and mechanical work is
exactly what a gated agent farm does best and never tires of.

## The roster

| Real-life role | Factory role | Skills (procedures) | Gate (mechanical half) |
|---|---|---|---|
| Founder / product owner | **User** | judgment, verdicts, one-way doors | `DECISIONS.md` promotion to `agreed`; Face Law (CLAUDE.md §9) |
| Design lead | **Teacher** | `grill-with-docs`, `spec-driven-development`, `api-and-interface-design` | `tasks/check-spec-contract.mjs` — proposal states strongest objection + NOT PROVEN; every requirement has a scenario; every task has a headless Verify |
| Staff engineer / architect | **Scholar + Teacher** | `improve-codebase-architecture`, `domain-modeling`, `context-engineering` | `DOCS/READINGS.md` citations; CONTEXT vocabulary; deepening opportunities recorded in DECISIONS/ADR form |
| Engineer | **Student** | `test-driven-development`, `incremental-implementation`, `debugging-and-error-recovery`, `diagnose` | red-first task gates with exact `Verify:` commands; <100 LOC per unit; one commit per closed phase (T45) |
| Reviewer | **Critic** | `code-review-and-quality` (five axes: correctness, readability, architecture, security, performance) | the critic pass in `DOCS/EXECUTION-STYLE.md` move 6; findings numbered with severity; no rubber-stamp |
| QA / release engineer | **Gatekeeper** | `testing-harness`, `performance-optimization`, `browser-testing-with-devtools` | `./verify.sh` (787 lines, exit 0, prints NOT PROVEN); `pnpm check`; settle probe (T47) |
| DevOps / SRE | **Operator** | `ci-cd-and-automation`, `shipping-and-launch`, `git-workflow-and-versioning` | `night.sh` + `tasks/night/settle-probe.sh`; `DOCS/GIT-PROTOCOL.md`; husky + commitlint |
| Loop scientist | **Loop closer** | (the agentic-loop change, `openspec/changes/agentic-loop/`) | `tasks/corpus/` records + lessons delta; `loop_unmechanized` refusal; evidence-driven `next[]` |
| Producer / PM | **Dispatcher** | `planning-and-task-breakdown`, `to-tickets`, `zoom-out` | `tasks/state.json` `next[]` (only closable units); swarm MANIFEST ownership; `check-swarm.mjs` |

## What the gate proves

`tasks/check-team.mjs` asserts, headless:

1. **The roster is closed** — TEAM.md names exactly the roles above; a role
   added is a decision, not a convenience.
2. **Every gate resolves** — each named gate file exists on disk; a gate that
   vanished is a fail, not a reminder.
3. **The loop is read before acting** — `tasks/corpus/` exists; when it holds
   zero records the gate prints the honest `NOT PROVEN` (the flywheel is law
   in CLAUDE.md §15 but empty in practice — `next[0]` builds it).
4. **The user role is never simulated** — Face Law verdicts, `agreed`
   promotions, and the visual judgment stay the user's acts; no agent gate
   asserts them.

## NOT PROVEN

- That any role performs as well as its human counterpart — the claim is
  staffing, not equivalence.
- That the loop scientist can run — `tasks/corpus/` has zero records and no
  lessons delta exists (`next[0]`: the agentic-loop change).
- That a reviewer role catches what a human reviewer catches — no
  measurement of agent-review precision exists.
