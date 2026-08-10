# SPEC-STANDARD — How Specifications Are Written

> Status: **agreed** (user-promoted 2026-08-10, T51). This is the
> meta-specification: the standard every other specification in this
> repository is held to. It encodes the precision bar the
> user asked for — the discipline a national standards body (NIST, ISO, IETF)
> applies to its specifications: defined terms, numbered individually-falsifiable
> requirements, conformance language, traceability, and honest `NOT PROVEN`
> boundaries. Where this file and `CLAUDE.md` disagree, `CLAUDE.md` wins.

## 1. Scope

This standard governs every specification document in this repository:
- `openspec/changes/**/proposal.md` — change proposals
- `openspec/changes/**/spec.md` — capability specs
- `DOCS/SYSTEM-RULES.md` — the governing rules
- `DOCS/**` standing-law documents that make requirements

It does not govern informal notes (`tasks/session.log`), corpus records, or
session transcripts.

## 2. Normative references

Every requirement in this repository traces, through its spec, to:
- `DOCS/VISION-LOCK.md` — product direction (the root authority)
- `CLAUDE.md` — the law (paradigm, gates, stage, Face Law)
- `DOCS/FACTORY.md` — the mechanism (roles, queue, sittings)
- `DOCS/CONSTRUCTIVE_MODELING.md` — data integrity discipline
- `DOCS/SYSTEM-RULES.md` — the governing rules (IR, refusal, projection, gen/runtime contract)
- RFC 2119 — conformance keyword semantics

## 3. Defined terms (ubiquitous language)

A specification MUST define every term it uses that is not below. Terms MUST be
capitalized consistently and a spec that introduces more than three new terms
MUST list them in a "Definitions" section.

| Term | Definition |
|------|-----------|
| **document** | the append-only event log; the source of truth (VISION-LOCK) |
| **fold** | `fold(events) → state`; pure, deterministic, replayable |
| **projection** | a view derived from folded state (GUI, native, web, generated, textual) |
| **IR** | intermediate representation. Canonical = `kernel.ir.Ir.App` (the tree). Running = flat TS `State` (§SYSTEM-RULES) |
| **App** | `kernel.ir.Ir.App` — `{v, cells, edges, root, clock?}` |
| **State** | `Record<string, Record<string, number>>` — the flat TS IR produced by `ts/canvas/binding.ts` `fold_events` |
| **brief** | structured generation input (archetype, sections, constraints) |
| **target** | a replaceable output projection: React, Flutter, Svelte, Vue, Haxe |
| **refusal** | a named, zero-byte rejection at a boundary; records `{rule, path}` |
| **gate** | a script that exits non-zero on failure |
| **NOT PROVEN** | an honest statement of what a gate did not verify |

## 4. Conformance language (RFC 2119)

Specifications MUST use these keywords with their RFC 2119 semantics. Lowercase
"must"/"should"/"may" is prose, not a requirement.

| Keyword | Meaning |
|---------|---------|
| MUST / REQUIRED / SHALL | absolute requirement; testable |
| MUST NOT / SHALL NOT | absolute prohibition |
| SHOULD / RECOMMENDED | valid reasons may ignore in a named case |
| MAY / OPTIONAL | truly optional |

## 5. Requirement format

Every requirement MUST be:
1. **Numbered** — stable id `<spec-prefix>-<n>` (e.g. `IR-3`, `ED-12`). Stable
   across revisions; retired requirements are marked `WITHDRAWN`, never
   renumbered.
2. **Singular** — one falsifiable claim. A requirement whose "and" tests two
   things is two requirements.
3. **Testable** — accompanied by a named conformance test/gate that exits
   non-zero when unmet. `Verify:` is mandatory.
4. **Bounded** — states its coverage and names at least one case it does NOT
   cover (a `NOT PROVEN` clause).

Example:

```
- [ ] IR-4 The IR MUST NOT carry framework-specific element names. Node kinds
      are the 9 N* constructors defined in `kernel/ir/Ir.hx:131`; a 10th
      constructor or a `div`/`span` string is a violation.
      Verify: `bash -lc 'cargo run --bin check-ir-purity'` (greps node kinds
      against the 9-constructor allowlist; exits non-zero on a foreign name)
      NOT PROVEN: that the 9 constructors express every target projection —
      adequacy is a product verdict.
```

## 6. Traceability

Every change proposal MUST carry a traceability block:

```
- Vision: <VISION-LOCK clause this serves>
- Governing rules: <SYSTEM-RULES requirements implemented>
- Consumes: <specs/contracts this depends on>
- Produces: <specs/contracts this makes available>
- Falsifier: <the gate that disproves this change's thesis>
```

A requirement that traces to no vision clause and no governing rule is scope
drift and MUST be refused (`brief_unplanned`).

## 7. Conformance classes

A specification defines one conformance class: the set of MUST requirements.
Conformance is measured against MUST only. SHOULD are goals; MAY are noted
options.

## 8. Honest boundaries (NOT PROVEN)

Every spec MUST close with a `## NOT PROVEN` section naming:
- what the gates do not verify (visual quality, runtime behavior, user verdict)
- what requires a human act (Face Law §9 — no visual gate is self-certified;
  the agent serves, the user judges)
- what requires a stronger experiment

A green gate beside an honest `NOT PROVEN` is worth more than a green gate
that implies more than it tested.

## 9. Precision discipline

Specifications MUST prefer:
- **Numbers over adjectives** — "320 / 768 / 1440" not "mobile, tablet, desktop";
  "≤256 chars" not "short strings"; "≤2 repair attempts" not "a few retries";
  "`≤100` LOC per unit" not "small".
- **Named files over abstractions** — "`kernel/ir/Ir.hx:131`" not "the IR module".
- **Complete enumerations over "etc."** — a closed set is listed in full.
- **Red-first for bugs** — a defect fix shows the failing repro before the fix.

These words MUST NOT appear in a requirement unless immediately bound to a
named test: "appropriate", "reasonable", "good", "nice", "user-friendly",
"intuitive", "robust", "seamless".

## 10. Status and versioning

Status: `proposed` → `agreed` → `superseded` / `withdrawn` / `refused`. Recorded
in `DOCS/DECISIONS.md` (T-number) and the spec header. A spec making
requirements without a T-number is `proposed`; promotion to `agreed` is a user
act.

## 11. Self-verification

This meta-spec is subject to its own bar. Conformance test:
- Verify: `node tasks/check-spec-contract.mjs <spec-name>` confirms every
  requirement is numbered, has a `Verify` line, and traces to vision or
  SYSTEM-RULES.
- NOT PROVEN: that following this standard produces better specifications —
  measured by the generative loop's lesson delta over time.
