# Proposal: deploy — the eventual architecture, spec-only until the local proof

> **Status:** proposed 2026-08-07.
> **Release:** post-local-proof — the build lane opens only when the local-proof
> gate below is green, not on a date (APP-LADDER timing rule: a date slips
> before a gate does).
> **Language:** Rust + TypeScript — T1 agreed. No new toolchain.
> **Named by:** LAUNCH-01 (day pass live on Vercel = the August-close line), T24
> (Vercel hosts the publish lane), OPS.md (the relay playbook this extends).
> **Depends on:** rungs 01–08, the launch loop, the golem provider seam, the
> live-model leg, OPS.md's valoricd. Nothing else.

## Strongest objection

The strongest objection to any deployment change here is that hosting is where
a local-first product silently becomes server-dependent: one VM that holds
state is a second source of truth, and a tier contract written on paper is not
proof the tiers will stay caches. This change answers by freezing the claim
first — the log is the truth, every tier is disposable, MTTR is replay — and
by gating the build lane behind the local-proof gate. A tier that cannot be
proven disposable is refused (`deploy02_not_proven`), never built.

## Why

The product is local-first by law: the log is the truth on the user's disk, the
server is a relay and a cache, and public binding is a user gate (OPS.md bind
law). The deployment question is therefore not "how do we host the product" —
it is **"how do we allocate disposable compute to projects without ever making
a VM load-bearing."** This change is the specification for that: the tier
contract, the sizing rule, the energy equations the gate ledger must print, and
the refusal list that keeps the eventual deployment honest.

The falsifiable claim, one line: **a user's project never depends on a specific
VM — the log is the truth, every tier is a cache, and a dead VM costs nothing
because MTTR is replay (T27).** If any future tier needs to be a vault, it is
not built; it is named and refused.

## The local-proof gate (the only gate that matters here)

This change is spec-only; its build lane opens only when all five are green:

1. Full `./verify.sh` PASS exit 0 on a quiet tree.
2. The live-model leg: a real model runs the launch journey end to end on
   localhost, latency printed honestly (PAPER-VS-VALORIC v2 prints it).
3. Rung 08 green — the factory's first full loop, prompt → document → shipped
   app, proven on disk (APP-LADDER "decent state").
4. User verdicts on the face (:4173) and the launch demo (:4184).
5. Two-device relay E2E against live valoricd on loopback (rung-07).

Before that gate, this change ships only contracts: proposal, spec, tasks —
exactly the `venues` pattern (written now, built after the ladder precondition).

## The architecture (what the spec freezes)

- **T0 control plane** — one tiny VM (1 vCPU / 512MB): valoricd + PocketBase +
  publisher. Stateless; the store is a cache of logs.
- **T1 per-project workers** — spawned per active project for emit/build/
  publish jobs; sized by job class (sync ≈ nothing, emit/build ≈ 1 vCPU/512MB,
  publish ≈ 1 vCPU/1GB); pooled, torn down on idle; rehydrate = pull the
  canonical log (T20 full-log exchange).
- **T2 GPU burst (golem only)** — no persistent GPU; one shared GPU VM at
  day-pass scale; the smallest quantized (fp8/int4) model that clears the
  frozen 20-prompt bar (the grammar guards, the model only needs to parse).
- **T3 publish** — Vercel free tier first (T24); never our own VM.

Sizing rule: pool for median, queue absorbs spikes (queue-never-refuse law).
All projection/evaluation runs in-browser via WASM — the server never folds.

## The energy equations (gate ledger metrics)

- **Cost per accepted artifact:** `C = base + k·(1 − accept_rate(t))` — the
  corpus raises accept-rate; C falls per user. Printed weekly.
- **Compute per user:** `< $2/user/mo` at 100 users, `< $0.50` at 1,000, or the
  ratio is reported NOT PROVEN with the honest number.

## What it refuses

- **No build before the local proof** — a tier built before the gate is a
  refusal (`deploy02_not_proven`), not a shortcut.
- **No public bind without the user's ruling** (OPS.md bind law).
- **No second source of truth** — every tier is a cache; a VM's disk is
  disposable (backup the user's document, not the relay).
- **No per-project DB** — one canonical file per project; PocketBase is the
  factory DB (T26).
- **No GPU for rendering** — GPU exists for golem inference only.

## Open questions

1. **Provider (exe.dev assumed for T0–T2):** which VM provider is the default
   and what is its minimum unit? Draft answer: whatever rents a 1 vCPU/512MB
   box for pennies; the tiers are provider-agnostic (0.9).
2. **Model choice for the golem provider:** the user owns it (golem design
   DECIDE sitting). Draft default: a quantized open-weight model behind the
   one-interface seam, chosen for first-token latency under 1s (0.8).
3. **Public bind ruling:** T0's valoricd must answer non-loopback hosts; that
   decision is the user's act (OPS.md bind law, 0.9 it opens with the gate).

## What closes it

This change is spec-only and closes on the openspec validation
(`openspec validate --change deploy`) and its tasks' own greps. The build lane
opens later from the frozen spec, and the ladder's NOT BUILT lines flip only
on a green build — never here.
