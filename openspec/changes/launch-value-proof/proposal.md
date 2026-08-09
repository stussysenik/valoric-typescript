# Proposal: launch-value-proof — prove the paid outcome before adding surface area

> **Status:** proposed 2026-08-09.
> **Release:** first chargeable wedge.
> **Depends on:** `launch-loop`, `model-contract`, `publish`, `persist`.

## Strongest objection

Valoric may have a coherent document engine and an impressive demo, but that is not
evidence that a person will pay. More infrastructure, more model context, and more
curriculum references do not resolve that objection. The only useful next proof is a
named user completing and repeating one value event.

## Why

The product needs one return-triggering outcome before it needs more features:

> A creator describes or imports a brief, edits the resulting document, publishes a
> runnable artifact, reopens it, and can explain what was preserved.

The current launch surface already composes most of this loop. This change makes the
artifact and evidence honest, makes the paid boundary explicit, and records the
cheapest experiment that can move economics from `NOT PROVEN` to measured.

## What this is

1. One canonical launch app. No parallel app ladder work for this change.
2. One deterministic proof packet containing the input, event count, emitted asset list,
   artifact fingerprint, reopen equality, refusal outcomes, and measured timings.
3. One user-visible paid boundary: early access is offered only after publish/reopen,
   never before the user sees value.
4. One named patient completes the event twice. The second run tests return value, not
   the first-run novelty.
5. One context-efficient work order per implementation slice. The spec is the durable
   context; agents read only the relevant slice and its gate.

## What this is not

- Not a zero-knowledge cryptographic proof. The packet is reproducible evidence, not a
  privacy protocol. A cryptographic proof requires a separate security decision.
- Not a provider benchmark. The frozen tape proves offline behavior only; live model
  quality and provider cost remain unproven until an approved provider run.
- Not a general KV-cache or prompt-optimization subsystem. Context reuse is handled by
  small stable specs, bounded task packets, and no repeated broad-repo narration.
- Not a computer-science curriculum feature. The curriculum may guide engineering
  judgment, but it is not shipped product scope or a substitute for user evidence.
- Not auth, teams, billing plans, collaboration, analytics, or a rewrite of the kernel.

## Simplest viable design

Keep one log, one fold, and one publish artifact. Extend the existing launch journey so
the files emitted during preview are the files packed into the artifact. Render the
artifact manifest and reopen result in the same launch surface. Record the proof packet
locally. Use the existing checkout seam as an approval boundary; do not charge during
this change without explicit user confirmation and a live provider configuration.

## Cost and context discipline

- Every task names its exact files and one executable gate.
- No task asks an agent to reread the whole repository.
- No generated prose is treated as proof; only test output, artifact bytes, and the
  named user's verdict count.
- Provider calls are opt-in, capped, and never required by local gates.
- The packet records input and output sizes, but does not claim a KV-cache saving until
  a real provider measurement exists.

## Economics experiment

The first paid hypothesis is: a solo creator or small production team will pay for a
repeatable prompt/import → edit → publish → reopen loop that preserves a runnable
artifact. The experiment records price, provider cost, compute, storage, review cost,
conversion intent, and repeat completion. Unknown values remain `NOT PROVEN`.

## Gate that matters

The change is mechanically ready when the launch unit test proves emitted assets survive
publish/reopen, the browser probe proves the visible loop at 320/768/1440 widths, and
the proof packet is deterministic. It is commercially validated only when the named
user completes and repeats the event. The visual verdict and willingness to pay remain
the user's acts.

## Open questions

- User decision: price and payment provider configuration.
- User decision: the named first patient and whether the second run is on the same or a
  different brief.
- Separate future decision: whether any privacy-preserving or cryptographic proof is
  worth building after the paid event is measured.
