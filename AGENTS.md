# AGENTS.md — shared agent bootstrap

The repository law is `CLAUDE.md`. The sprint cadence is `CODEX.md`. Gemini-specific
surface rules remain in `GEMINI.md`. All agents share the execution harness in
`DOCS/AGENT-REASONING.md`. Git is governed by `DOCS/GIT-PROTOCOL.md` (T38): a phase
whose gates are green on a settled tree is committed by the agent so the next agent
starts clean; in-flight churn is never committed. The unattended overnight loop is
`DOCS/NIGHT.md` (`night.sh` + `.opencode/agent/night.md`): the mechanized Ralph,
cost-capped, one gate-green phase per fresh session, resumable any night.

Before acting:

1. Translate the raw request from `-1 -> 0`: user, job, artifact, constraints, approval
   boundary, loss functions, mode, and falsifiable gate.
2. Translate the brief from `0 -> 1`: relevant context, red repro, smallest vertical
   slice, focused verification, critic pass, and durable checkpoint.
3. State facts, inferences, hypotheses, and `NOT PROVEN` claims separately.
4. Ask only a blocking question. Otherwise choose a reversible default and act.
5. Never use generated LOC, agent activity, or green internal tests as a substitute for
   user value, trust, payment, or artifact quality.

Read `DOCS/AGENT-REASONING.md` before starting a factory, autoresearch, Ralph, agent,
parallel, or concurrent session. It is the shared prompt and harness, not a second
product model.
