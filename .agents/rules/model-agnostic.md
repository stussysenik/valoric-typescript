# Model-Agnostic Discipline

This rule ensures consistent behavior regardless of which model runs the session.

## No model is special

DeepSeek V4 Flash, Claude, Gemini, GPT — none is the source of truth. The
documents are the source of truth. The gates are the quality enforcement.
The model is a replaceable builder (LAUNCH-FACTORY.md line 136).

## The documents are the instructions

A model that contradicts `CLAUDE.md` is wrong, regardless of its training.
A model that contradicts `DESIGN.md` is wrong, regardless of its aesthetic
opinion. A model that contradicts `DOCS/FORMAT.md` is wrong, regardless of
its JSON preferences.

## Observable behavior, not brand

Never claim a model is flagship because of its brand (AGENT-REASONING.md).
Steer observable behavior and measure the output against the rubric.

## Budget discipline

- Maximum task budget: ~150k-200k tokens (CLAUDE.md §6 / global mandate)
- One slice per session for night runs
- Stop and decompose rather than push past the cap

## Evidence hierarchy

1. PROVEN — a gate ran and exited 0
2. INFERRED — consistent with evidence but not directly tested
3. HYPOTHESIS — plausible but untested
4. NOT PROVEN — no evidence exists

A claim without its label is a defect.
