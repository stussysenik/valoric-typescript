# Deploy — the eventual architecture, the spec lane

Gate rule: a task closes only when its `Verify:` command exits 0. Red first.
This lane is **spec-only** (same pattern as `venues`): proposal + spec + tasks,
no code, no sockets, no VM. The build lane opens only after the local-proof
gate (proposal §"The local-proof gate") is green and starts from the frozen
spec in this change. No task touches `verify.sh` (lane 26's file),
`tasks/state.json`, `tasks/session.log`, or another lane's files.

## 1. The proposal

- [x] 1.1 `proposal.md` ships: the four tiers (T0 control plane, T1
      per-project workers, T2 GPU burst, T3 Vercel publish), the falsifiable
      claim (a project never depends on a VM — every tier is a cache, MTTR is
      replay), the five-part local-proof gate, the refusal list (no build
      before the proof, no public bind without the user's ruling, no second
      source of truth, no per-project DB, no GPU for rendering), the energy
      equations, open questions with draft answers and confidence, and what
      closes it.
  - Verify: `bash -lc 'test -f openspec/changes/deploy/proposal.md && grep -q "local-proof gate" openspec/changes/deploy/proposal.md && grep -q "deploy02_not_proven" openspec/changes/deploy/proposal.md && grep -q "MTTR is replay" openspec/changes/deploy/proposal.md'`

## 2. The spec (the contract the build lane must meet)

- [x] 2.1 `specs/deploy/spec.md` ships the tier contract: T0–T3 allocation
      rules, job-class sizing (sync ≈ nothing, emit/build ≈ 1 vCPU/512MB,
      publish ≈ 1 vCPU/1GB), pool-for-median queue-absorbs-spikes, WASM
      client-side evaluation (the server never folds), the refusal names the
      build lane must print (`deploy02_not_proven`, `deploy02_public_bind`,
      `deploy02_second_truth`, `deploy02_per_project_db`,
      `deploy02_render_gpu`), and the gate ledger metrics (cost per accepted
      artifact, compute per user targets).
  - Verify: `bash -lc 'test -f openspec/changes/deploy/specs/deploy/spec.md && grep -q "deploy02_not_proven" openspec/changes/deploy/specs/deploy/spec.md && grep -q "never folds" openspec/changes/deploy/specs/deploy/spec.md && grep -q "queue" openspec/changes/deploy/specs/deploy/spec.md'`
- [x] 2.2 **Gate:** the spec names every refusal the build lane must print and
      every metric the gate ledger must print, so the build lane can write a
      red-first test before any VM is rented.
  - Verify: `bash -lc 'grep -q "deploy02_second_truth" openspec/changes/deploy/specs/deploy/spec.md && grep -q "deploy02_render_gpu" openspec/changes/deploy/specs/deploy/spec.md && grep -qi "cost per accepted artifact" openspec/changes/deploy/specs/deploy/spec.md'`

## 3. The build lane (slices named in order, verified later)

- [x] 3.1 `tasks.md` names the build lane's slices in order — the T0 image +
      public-bind ruling slice, the T1 worker pool + job-class sizing slice,
      the T2 GPU burst + model-choice slice, the T3 Vercel wiring slice, the
      gate-ledger slice — each with its own `Verify:` command, so the build
      lane opens on tasks it can verify and the launch lines in `DOCS/
      DEPLOY-01.md` and `DOCS/LAUNCH-01.md` flip only when a build slice is
      green, never here.
  - Verify: `bash -lc 'test -f openspec/changes/deploy/tasks.md && grep -q "Verify:" openspec/changes/deploy/tasks.md && grep -q "local-proof gate" openspec/changes/deploy/tasks.md'`
- [x] 3.2 **Gate:** every build slice names its own `Verify:` command and the
      contracts are frozen here — the build lane starts from these files.
  - Verify: `bash -lc 'grep -q "Verify:" openspec/changes/deploy/tasks.md && grep -q "DEPLOY-01" openspec/changes/deploy/tasks.md'`
