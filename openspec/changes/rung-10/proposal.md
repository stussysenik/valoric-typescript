# Proposal: rung-10 — published artifact, the third verb's hard gate

> **Status:** proposed 2026-08-07 — **spec + tasks only; the build is a later
> lane** (MANIFEST lane 11). The proposal freezes the contract; the rung app
> is built after the contract is green.
> **Release:** proof-plan horizon (DOCS/APP-LADDER.md) — November firsts.
> **Language:** TypeScript only — T1 agreed (the rung touches no core surface;
> the pack format stays the v0.1.0 log + VPK1 manifest).
> **Depends on:** rung-01 (publish → reopen byte-identical), launch-loop
> (closed: publish/reopen fold-equal, determinism proven twice), emit-react
> (closed), ledger (closed), rung-06 (multi-surface deterministic emit).

## Why

Rungs 01–09 proved the loop lives. Rung 10 hardens the **publish verb** — the
moment the document leaves the tree and becomes a thing other people run.
The ladder's gate (DOCS/APP-LADDER.md rung 10) is the contract:

**same project version → byte-identical publish; artifact state agrees with
preview.**

The falsifiable claim: a person publishes the same project version twice and
receives the same bytes; and the running artifact is the preview, not a second
drawing of it. VISION-A4 §3 and §5 name the doctrine: published artifacts are
**projections, never rewrites** — the artifact's log is the document's log,
and every output is a typed contract with a versioned signature.

## The strongest objection

A deterministic pack is only worth as much as the version it proves.
Today "same project version" has no home: `runtimeVersion` is a
caller-spelled literal at both call sites, the manifest is unpinned, and
preview agreement is asserted instead of gated. Hardening the pack before
version becomes document data would pin the wrong bytes and call it
determinism.

## NOT PROVEN

This rung proves the pack law headlessly; it does not prove that a real
user runs the published artifact, that the host-page projection is
visually correct, or that any consumer adopts the pack format. The visual
verdict and live hosting stay `NOT RUN: user review required`.

## What the current seam does not yet prove

Verified against `ts/publish.ts` (read-only, launch-loop's file):

- The pack is deterministic **for identical inputs** — proven by launch-loop
  and `ts/test-publish.ts` (identical inputs → identical bytes, unpacked
  artifact replays to the source state).
- But `runtimeVersion: '0.1.0'` is a **caller-spelled literal** at both call
  sites (`ts/launch.ts`, `ts/test-publish.ts`). "Same project version" has no
  home: nothing in the document or the log carries the version, so the
  artifact cannot prove which version it is.
- The manifest is **unpinned**: no fingerprint of the packed log, so a
  drifted artifact is not refused by name at the boundary.
- The preview and the artifact are **separately produced** (emit vs pack):
  their agreement is asserted, not gated.
- The artifact unpacks to bytes; "runnable" — host page + emitted files +
  assets, built from the unpacked log alone — is not a contract.

## What is frozen here (the contract)

- **Version is document data.** The project version lives in the document
  (ledger data, typed), the manifest carries it, and no caller ever spells
  it. `runtimeVersion` stops being a free literal; the pack reads the
  version the way it reads the log.
- **Deterministic pack, pinned.** Identical project version → identical
  artifact bytes, asserted twice (same-input equality plus a pinned
  fingerprint of the pack, the relay's `RELAY_FINGERPRINT` method — an
  independent seed, asserted on the same leg).
- **Preview agreement is a gate.** The artifact's log folds to the state the
  preview showed; the gate is fold-equality, not prose.
- **Runnable projection.** The artifact carries the emitted files and
  assets; a host page built from the unpacked artifact alone serves them —
  no second model of the document (T1's drift machine, refused).
- **Refusal list written, not guessed** (rung law): every construct the
  pack/artifact boundary refuses is named with the refusal id, and a refused
  pack changes zero bytes. The existing four pack refusals
  (`publish_invalid_header`, `publish_truncated`, `publish_invalid_manifest`,
  `publish_unexpected_bytes`) are reused; new boundary refusals get new
  names.

## What it refuses

- **A caller-spelled version.** The pack refuses a project whose version is
  not document data, by name.
- **An unpinned artifact.** A manifest whose fingerprint does not match the
  log refuses by name.
- **Preview drift.** An artifact whose unpacked log does not fold to the
  previewed state refuses by name.
- **A second model.** No regeneration of the document from the artifact's
  files; the log is the memory (VISION-A4 §3).
- **Server work.** No accounts, no CDN, no signing, no hosting seam. Vercel
  hosting is the named deferred list (T26), not this rung.

## Open questions

None binding. Version as document data and the pinned pack are the
contract's defaults; the spec and tasks spell both. The build lane inherits
this proposal and adds no new seams.

## What closes it

1. `openspec/changes/rung-10/specs/pack/spec.md` names the pack contract:
   version-as-data, same-version byte determinism, the pinned fingerprint,
   preview fold-equality, the refusal list.
2. `openspec/changes/rung-10/tasks.md` splits the contract into red-first
   tasks, each with its own gate.
3. The build lane (a later lane) ships `apps/rung-10/` and strikes the
   rung's `NOT BUILT` line in `DOCS/VISION-A4.md` when the gate is green.
