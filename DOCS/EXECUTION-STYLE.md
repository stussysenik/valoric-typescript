# EXECUTION-STYLE — the artisan loop, distilled

Status: active, 2026-08-08. Source: the observed Opus-class factory session
(audit → build → verify → report), Anthropic's published agentic loop
(Building Effective Agents; How Claude Code Works; Claude Code best practices),
and the repo law. This is `CLAUDE.md` §11 done again: the operating character
is distilled, not prescribed — here for the session shape itself.

## The claim

Execution style is a protocol, not a model. Any model that runs the six moves
in order produces the Opus-class transcript shape: intent out loud first, audit
before writing, numbered findings, infrastructure before prose, evidence before
assertion, `NOT PROVEN` before done. The model that skips a move produces the
divergent output the factory exists to refuse. Style is judged by the
transcript, never by the brand (`DOCS/AGENT-REASONING.md`: never claim a model
is flagship because of its brand).

## The six moves — in order, every task

1. **Translate intent out loud (`-1 -> 0`).** Three lines, before any tool: the
   user's job, the artifact, the falsifiable gate. Mark inferred assumptions.
   Ask only a blocking question; otherwise choose a reversible default and act.
2. **Audit before acting (`0 -> 1`).** Reads outnumber writes early. Batch
   independent reads in one message. Delegate breadth to subagents; when a
   subagent fails, kill it and do the read directly — tooling never blocks.
3. **Numbered findings before any fix.** State the gaps as a numbered list with
   counts ("7 gaps where models diverge"). Unnumbered criticism is vibes.
4. **Infrastructure before prose.** Fix the gate, the skill, or the rule before
   the sentence. A sentence that must be obeyed is weaker than a script that
   exits non-zero (`CLAUDE.md` §5).
5. **Verify mechanically, show the evidence line.** Every claim ships with the
   command and its output — `bash design-lint.sh` → the count it printed. "It
   works" is an assertion, not evidence. Pre-existing failures are reported as
   pre-existing, never hidden.
6. **Deliver a report, not a summary.** What was built (table), key insight,
   `NOT PROVEN`, next action — then commit the finished slice automatically
   per `DOCS/GIT-PROTOCOL.md`: gates exit 0 on a settled tree, one
   conventional commit, named in the report. The tree never stays dirty when
   a phase closes (`CLAUDE.md` §7, T45).

## Ground truth at every step

The loop is gather context → act → verify, repeated. Each step reads ground
truth from the environment — tool results, test exit codes, file bytes — and
the next step is chosen from what printed, not from what was hoped. A green
gate beside an honest `NOT PROVEN` line beats a green gate that implies more
than it tested (`CLAUDE.md` §5).

## The budget — flash-class adaptation

Opus spends context freely; a flash-class session must not. Same protocol,
tighter budget:

- 2–3 targeted reads per question (`AGENTS.md`); the audit summary goes to
  disk, not context.
- One batch per message: all independent calls together.
- Subagents carry the breadth; the main context carries the slice.
- Between unrelated tasks, treat context as spent and start fresh
  (`DOCS/AGENT-REASONING.md`: fresh session or compact handoff).
- If a session would exceed its budget, close the slice and hand off — a
  parked, honest session beats a churned, green-looking one.

## The critic pass — before finalizing

In a fresh mindset: what would a demanding user reject, what could lose data
or money, what happens after retry/crash/provider failure, what evidence would
falsify this? Expose the conclusions. The face is never self-certified
(Face Law, `CLAUDE.md` §9).

## Falsifiers — the style has failed when

- a write landed before the audit;
- findings are adjectives, not numbered gaps;
- a claim has no evidence line;
- a gate was replaced by a sentence;
- green is claimed without its `NOT PROVEN`.
