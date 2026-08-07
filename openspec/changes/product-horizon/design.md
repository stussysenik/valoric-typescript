# Design: product-horizon

## Dependency direction

```text
canonical log -> fold and gates -> projections -> adapters -> publish and edge
```

The workbench never owns document truth. Adapters translate at the boundary and
are tested with fixtures. The edge persists or relays canonical bytes but does
not invent server state that cannot be replayed locally.

## Release waves

### Wave A: launch face

Complete the current `mvp` change. Make one served page feel like a professional
tool: device frame, Design/Logic/Motion pages, agent panel, live event counts,
project switcher, and history visible in the normal workflow.

### Wave B: publish proof

Define and implement one deterministic binary package containing document bytes,
runtime version, assets, and target metadata. Verify unpack -> replay -> render
parity. Keep the source log separately inspectable.

### Wave C: brownfield React and Expo

Import a constrained React fixture, preserve unsupported constructs as named
refusals, edit the accepted subset, and publish it. Add Expo only after the
React fixture proves the adapter seam and mobile preview requirements are known.

### Wave D: second target and resource seam

Use Flutter or Expo as the second target, selected by the open question in the
strategy document. Add one typed resource adapter, initially local or loopback,
with snapshot versioning and a replay test.

### Wave E: graph and motion depth

Upgrade read-only Logic and Motion projections to editors. Add bounded graph
evaluation, state machines, timeline scrubbing, typed motion tokens, and backend
registries for Motion/GSAP/Origami-compatible execution.

### Wave F: universal adapters

Add Svelte, Vue, Next, Haxe research interchange, Python providers, and optional
Lua edge extensions only as registry entries with explicit contracts. No target
name enters core algebra code.

## Key risks

| Risk | Consequence | Mitigation |
|---|---|---|
| Feature breadth outruns launch | impressive shell, no dependable product | one vertical slice and hard refusal list |
| Binary output hides source | users lose trust and migration ability | binary is publish artifact; log remains canonical |
| Turing-complete graphs hang | preview is not total or replayable | step/resource budgets and named refusal |
| Import silently loses code | brownfield users discover corruption late | path-qualified refusal and fixture corpus |
| Database becomes second truth | offline and replay guarantees fail | typed snapshots and log reconstruction gate |
| Motion becomes stringly typed | target drift and broken parity | closed motion tokens plus registry backends |

## Verification checkpoints

After each wave, run `./verify.sh`, `pnpm check`, and the relevant Rust tests.
Browser behavior requires a real served-page check; visual approval remains a
user judgment and is never self-certified by a green script.
