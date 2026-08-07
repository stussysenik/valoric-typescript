# OpenSpec Contract — implementation-ready changes

This is the authoring contract for every future change. `CLAUDE.md` remains repository
law. `openspec/changes/model-contract/` remains the sole executable product truth for
model-assisted building. This file defines the minimum shape every other change must
meet before implementation.

## Required files

Every open change has:

- `proposal.md`: strongest objection, user need, artifact, scope, refusal list,
  dependencies, open questions, and `NOT PROVEN` claims.
- `specs/<capability>/spec.md`: delta headers, requirements, and at least one
  `#### Scenario:` per requirement.
- `tasks.md`: ordered tasks with one owner, bounded scope, acceptance condition, exact
  headless `Verify:` command, and touched paths.

## Required spec content

The spec must answer, without chat context:

1. Who is the user and what job becomes easier?
2. What canonical state changes, and what remains a projection?
3. What are the input boundary, output artifact, approval boundary, and rollback path?
4. What invalid cases are refused, by stable name, before append or side effect?
5. What is deterministic, replayable, offline, and idempotent?
6. What is explicitly out of scope or `NOT PROVEN`?
7. What exact gate proves each requirement?

## Task contract

Each task is one independently closable slice. It must:

- touch no more than five files unless the task is a pure spec or generated artifact;
- have one named owning lane from `tasks/swarm/MANIFEST.md`;
- begin with a red test or static failing contract where behavior changes;
- use a deterministic, headless `Verify:` command;
- state what the gate does not prove;
- stop on ambiguity and route the defect back to the spec author.

## Verification policy

Agents do not invoke Chrome DevTools MCP, browser automation, GUIs, screenshots, or
served-surface inspection unless the user explicitly requests a review in that session.
The default evidence set is unit tests, pure integration tests, type checks, lint,
property tests, replay/convergence checks, and deterministic artifact byte comparisons.
Visual claims remain `NOT PROVEN` until the user reviews them.

## Agent assignment

The factory has twelve lanes. Lane 01 owns spec readiness and implementation contracts;
lanes 02–08 own disjoint product/runtime surfaces; lane 09 owns cumulative gates; lane
10 owns durable records; lane 11 dispatches and audits; lane 12 researches external
sources without changing product code. A change cannot enter the queue without one
owner and no overlapping path ownership.

## Model instruction

When a model receives a change, it must read this contract, the change's proposal,
spec, and tasks, then implement exactly one task. It must not invent requirements,
expand scope, use GUI evidence, or treat generated code volume as success. Its report is:

`PROVED | NOT PROVEN | TOUCHED | REFUSED | NEXT`
