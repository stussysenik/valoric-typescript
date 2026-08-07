# Proposal: rung-04 — brownfield import, the first patient

> **Status:** proposed 2026-08-07 — **spec-free until the patient is named.**
> The patient choice is a user gate (WEEK-01: Tue Aug 11, "CHOOSE THE
> PATIENT"), so this proposal freezes the *method*, not the patient.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — Aug 11 target.
> **Language:** TypeScript only — T1 agreed.
> **Depends on:** rung-01 (circle), rung-02 (runtime), rung-03 (motion),
> emit-react (closed), registry (closed), markup importers (closed).

## Why

Import is the dental procedure: the one thing a canvas competitor cannot do.
A real medium codebase (≤50k LOC / ~400 files, user's own project or a
public repo) is parsed through the registry's import lane (parse → named
refusals → events → re-emit), and the round trip lands in the log — every
representable construct becomes document events; everything else is refused
by name, never guessed, never dropped silently.

This is the moment the factory's "import > connect" doctrine (APP-LADDER)
stops being a sentence and starts being bytes.

## What is frozen here (the method)

- **The lane.** Import dispatches through the closed registry; unsupported
  constructs are named refusals with paths; a refused file changes zero
  bytes; a representable leaf re-imports to the same document events
  (the registry contract, unchanged).
- **The session budget.** 1–2k LOC per session, red-first, per rung law.
- **The report.** What imported, what refused by name, the refusal list
  per patient — a human-readable import report is a deliverable.
- **The refusal list is written per patient**, never guessed in advance:
  the patient's own unsupported constructs name it.

## Not frozen (user gates)

- The patient itself (user chooses, Tue Aug 11).
- The import depth target for v1 (user's call: parse-only vs full
  re-emit of the patient's file tree).

## Open questions

None binding. The patient choice is the only gate.

## What closes it

1. The patient is named by the user; the refusal list is written from the
   patient's own constructs.
2. The patient imports through the lane; the round trip lands as document
   events; the import report is delivered with honest `NOT PROVEN` lines.
3. `verify.sh` runs the patient leg and prints what it proved.
