# DEPLOY 01 — the eventual deployment architecture (spec-only, gated on local proof)

Status: playbook v1, 2026-08-07. **Spec only — nothing here deploys anything.** The
build lane opens only when the local-proof gate in `openspec/changes/deploy/proposal.md`
is green (full `verify.sh` PASS, live-model leg, rung 08 = decent state, user
verdicts). The falsifiable claim up top: **a user's project never depends on a
specific VM — the log is the truth, every tier is a cache, and a dead VM costs
nothing because MTTR is replay (T27).** Where this file claims a number, the
gate that prints it is named.

## The tiers

```
T0  control plane — ONE tiny VM (1 vCPU / 512MB): valoricd + PocketBase + publisher.
    Stateless: the store is a cache of logs that live on user disks (OPS.md).
T1  per-project workers — spawned per ACTIVE project: emit/build/publish jobs
    (esbuild, wasm-pack, template emission). 1 vCPU / 512MB–1GB, minutes-long,
    pooled, torn down on idle. Keyed by project id; rehydrate = pull the
    canonical log (T20 full-log exchange).
T2  GPU burst (golem only) — no persistent GPU. One shared GPU VM at day-pass
    scale; per-project GPU only while a project actively agents. Model = the
    SMALLEST quantized (fp8/int4) model that clears the frozen 20-prompt bar
    (golem design: the grammar guards, the model only needs to be parseable).
T3  publish — Vercel free tier first (T24). Never our own VM.
```

## Allocation rules (the "properly sized VM" answer)

- **Never size for a project's peak; size the pool for median and let the queue
  absorb spikes** (queue-never-refuse law, OPS.md).
- A worker is sized by job class, not by project: sync ≈ nothing, emit/build ≈
  1 vCPU / 512MB, publish ≈ 1 vCPU / 1GB. A project that needs more gets more
  only for the job's duration — the log makes rehydration free.
- **All projection and evaluation runs in-browser via WASM** — the server never
  folds. Client compute is free; that is the biggest minimalist lever.
- No idle GPUs, no warm big VMs, one canonical file per project.

## The energy equations (gate ledger metrics, printed weekly)

1. **Cost per accepted artifact:** `C = base + k·(1 − accept_rate(t))` — the
   corpus raises accept-rate and C falls per user. The whole company in one
   formula.
2. **Compute per user:** target `< $2/user/mo` at 100 users, `< $0.50` at 1,000.
   If the ratio is not falling, the corpus is not learning.
3. **Reliability = replay, not repair** (T27): the corpus is only a moat while
   replay never fails — a property test, not a promise.

## What it refuses

- **No build before the local proof.** The ladder comes first: full `verify.sh`
  exit 0 on a quiet tree, the live-model leg, rung 08 green (decent state),
  user verdicts on the face. A tier built before that is `deploy02_not_proven`
  refuse-to-build.
- **No public bind without the user's ruling** (OPS.md bind law is a user gate).
- **No second source of truth.** The server is a relay and a cache, never the
  vault; a VM's disk is disposable (backup the user's document, not the relay).
- **No per-project DB.** One canonical file per project; PocketBase is the
  factory DB (T26), separate and small.
- **No GPU for rendering.** Preview and emit are CPU/WASM; GPU exists for golem
  proposal inference only.

## NOT PROVEN (honest)

- Provider choice (exe.dev assumed for T0–T2; user rules).
- Model choice for the golem provider (user rules; default = a quantized
  open-weight model behind the one-interface seam).
- Load envelope: the relay has never run off a laptop (OPS.md NOT PROVEN list).

## The local-proof checklist this doc waits on

1. Full `./verify.sh` PASS exit 0 on a quiet tree.
2. Live-model leg: a real model runs the launch journey end to end on
   localhost, latency printed honestly (PAPER-VS-VALORIC v2 must print it).
3. Rung 08 green — the factory's first full loop, prompt → document → shipped
   app, proven on disk (APP-LADDER "decent state").
4. User verdicts on the face (:4173) and the launch demo (:4184).
5. Two-device relay E2E against live valoricd on loopback (rung-07).

Nothing in this file opens a socket, rents a VM, or spends a dollar.
