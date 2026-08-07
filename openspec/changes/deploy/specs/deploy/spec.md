# Spec: deploy — the tier contract and its refusals

> **Change:** deploy — spec-only. Builds open after the local-proof gate.
> **Falsifiable claim:** a user's project never depends on a specific VM — the
> log is the truth, every tier is a cache, and a dead VM costs nothing because
> MTTR is replay (T27). Any tier that must be a vault is a refusal, not a
> feature.

## ADDED Requirements

### Requirement: The tiers are caches, never a source of truth

The deployment SHALL allocate disposable compute in four tiers: T0 control
plane (valoricd + PocketBase + publisher, one 1 vCPU / 512MB VM, always on),
T1 per-project workers (emit/build/publish jobs, pooled and spawned per active
project, torn down on idle), T2 GPU burst (golem proposal inference only, one
shared GPU VM at day-pass scale, per-project only while actively agenting),
and T3 publish (Vercel free tier first, T24). The user's document SHALL live
on the user's disk and in the relay's cache; no tier SHALL become a source of
truth, and a dead VM SHALL cost nothing because recovery is replay (T27).

#### Scenario: A dead tier is a cache miss, not data loss
- **GIVEN** a worker VM that is killed mid-job
- **WHEN** the next job for that project starts
- **THEN** the worker rehydrates by pulling the canonical log (T20 full-log
  exchange) and the fold is byte-identical to the last folded state — the VM
  held no truth, so losing it lost nothing

#### Scenario: A tier that must be a vault is refused
- **GIVEN** a design where a tier would need to store state the log does not
  carry
- **WHEN** the build lane considers it
- **THEN** it is refused by name (`deploy02_second_truth`), never built — the
  log is the truth and every tier is a cache

### Requirement: Allocation is by job class, and the server never folds

Sizing SHALL be by job class, never by project: sync ≈ nothing (a file copy +
merge), emit/build ≈ 1 vCPU / 512MB, publish ≈ 1 vCPU / 1GB. The pool SHALL
be sized for the median load and SHALL queue to absorb spikes (queue-never-
refuse law, OPS.md); a project SHALL never be sized for its peak. All
projection, evaluation, and preview SHALL run client-side via WASM — the
server never folds. GPU SHALL exist only during a propose call, never for
rendering, preview, or emit; the model SHALL be the smallest quantized
(fp8/int4) one that clears the frozen 20-prompt bar (golem design — the
grammar guards, the model only needs to parse).

#### Scenario: A spike queues instead of refusing
- **GIVEN** more concurrent jobs than the median-sized pool holds
- **WHEN** a job arrives
- **THEN** it queues (queue-never-refuse), and the pool absorbs the spike
  without a per-project reservation

#### Scenario: The server never folds
- **GIVEN** a request that would require evaluating the document server-side
- **WHEN** the server receives it
- **THEN** it relays the log and runs bounded jobs only; evaluation happens
  client-side via WASM — a server-side fold is a refusal, not a feature

#### Scenario: GPU is refused for rendering
- **GIVEN** a rendering, preview, or emit request
- **WHEN** the build lane checks its resource class
- **THEN** it refuses `deploy02_render_gpu` — GPU exists for golem inference
  only

### Requirement: The refusal list is the build lane's named contract

The build lane SHALL print every refusal by name, exactly as spelled here:
`deploy02_not_proven` (a build slice attempted before the local-proof gate is
green), `deploy02_public_bind` (valoricd asked to bind a non-loopback host
without the user's ruling, OPS.md bind law), `deploy02_second_truth` (any
tier that would become a source of truth instead of a cache),
`deploy02_per_project_db` (any per-project database beyond the one canonical
file), and `deploy02_render_gpu` (GPU requested for rendering, preview, or
emit). A refusal SHALL name the rule and change no byte.

#### Scenario: A premature build is refused by name
- **GIVEN** a build slice attempted before the local-proof gate is green
- **WHEN** the slice runs
- **THEN** it refuses `deploy02_not_proven` by name and changes zero bytes —
  no VM is rented on a date, only on a green gate

#### Scenario: A public bind waits for the user
- **GIVEN** a request to bind valoricd to a non-loopback host
- **WHEN** the bind is attempted
- **THEN** it refuses `deploy02_public_bind` until the user rules (OPS.md bind
  law)

### Requirement: The gate ledger prints its metrics, whatever the numbers

The gate ledger SHALL print, weekly: cost per accepted artifact (`C = base +
k·(1 − accept_rate(t))` — the corpus raises accept-rate and C falls per
user), compute per user (targets `< $2/user/mo` at 100 users, `< $0.50` at
1,000; otherwise the honest number under `NOT PROVEN`), and replay
availability (a property test on the build lane's fixture logs — the corpus
is a moat only while replay never fails). A metric that is not printed SHALL
be reported `NOT PROVEN` with the honest number.

#### Scenario: The ledger prints an honest number
- **GIVEN** a week where compute per user exceeds the target
- **WHEN** the ledger is printed
- **THEN** it prints the actual number under `NOT PROVEN` — never the target
  dressed as a result

### Requirement: The build lane opens only on the local-proof gate

The build lane's first slice SHALL be a red-first test that all five
conditions hold; if any fails, it SHALL refuse `deploy02_not_proven` and
stop. The five: (1) full `./verify.sh` PASS exit 0 on a quiet tree; (2) the
live-model leg — a real model runs the launch journey end to end on
localhost with latency printed honestly; (3) rung 08 green — prompt →
document → shipped app on disk (APP-LADDER "decent state"); (4) user verdicts
recorded on the face (:4173) and the launch demo (:4184); (5) two-device
relay E2E against live valoricd on loopback (rung-07).

#### Scenario: The build lane's first slice is a gate, not a date
- **GIVEN** the build lane opens
- **WHEN** it runs its first slice
- **THEN** the slice is a red-first test of the five conditions, and any
  failure refuses `deploy02_not_proven` — a date never precedes a gate
  (APP-LADDER timing rule)

### Requirement: The round trip is byte-stable under any tier failure

A project's bytes on disk SHALL be identical before and after any tier
failure (the build lane replays the log and the fold is byte-identical); a
torn store file SHALL never lose the complete prefix (relay store law,
unchanged — this spec adds nothing to it); and nothing in this spec SHALL
open a socket, rent a VM, or spend a dollar — those are build-lane acts,
verified against this contract.

#### Scenario: A tier failure changes no byte
- **GIVEN** a project whose tier failed and recovered
- **WHEN** the build lane replays the log
- **THEN** the fold is byte-identical to the pre-failure fold and the on-disk
  bytes are unchanged

#### Scenario: This spec spends nothing
- **GIVEN** the spec-only lane
- **WHEN** it is validated
- **THEN** no socket is opened, no VM is rented, no dollar is spent — the
  contracts here are verified against later builds, never executed here
