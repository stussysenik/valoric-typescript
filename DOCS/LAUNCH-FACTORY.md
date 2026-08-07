# LAUNCH FACTORY — one month to a customer-visible proof

Status: active, 2026-08-07. This is the operating contract for the end-of-month
launch. It does not enlarge the product. It makes the existing product strategy
executable by parallel agents.

## The launch claim

**A person imports or describes a page, edits the running result, and publishes it
without a handoff.** The launch is successful when a stranger completes that loop and
would show the result to another person.

## Hard lint: the factory must serve a need

The launch is not a successful agent demo when it only proves that a prompt can pass a
grammar gate. The launch packet must name one user, one urgent job, one concrete artifact,
one return trigger, and one payment hypothesis. `DOCS/AGENT-REASONING.md` is the review
contract for every launch packet and factory session.

The 24/7 claim means asynchronous continuity, not unbounded autonomous mutation. While
the user is away, the factory may research, generate, test, compare, and prepare a typed
proposal. It must stop at the declared approval boundary. A return packet shows the
before/after artifact, evidence, refusals, unresolved questions, provider cost, and one
next recommendation. Publish, spending, protected decisions, and history destruction are
never implicit.

The decade-scale vision remains the horizon. This month proves one loop, not sixteen
venues.

## Domain language

- **Workspace**: the user's working environment.
- **Project**: one canonical document, event log, assets, and publish history.
- **Document**: typed data whose state is `fold(events)`.
- **Verb**: point, wire, or motion; each writes the same event path.
- **Proposal**: typed work from a human, importer, or model before acceptance.
- **Refusal**: named invalid work that appends zero document bytes.
- **Artifact**: deterministic output derived from a project version.
- **Patient**: an imported existing application or codebase.
- **Work packet**: the smallest independently verifiable unit of factory work.
- **Evidence**: a test result, URL, screenshot, benchmark, or user observation.

The factory is not a second product model. A work packet is planning data. Accepted
product work still enters the document through the same event and gate laws.

## Packet DSL

The canonical TypeScript contract is `tasks/protocol.ts`. A packet must state:

```ts
{
  id: 'import-react-patient',
  lane: 'adapter',
  objective: 'import and re-ship one real React page',
  owner: 'agent-import',
  dependsOn: [],
  inputs: ['fixture/apps/todo'],
  outputs: ['import plan', 'refusal list', 'round-trip evidence'],
  refusalCases: ['unsupported syntax is named by path'],
  gate: 'node --experimental-strip-types --test ts/test-patient.ts',
  launchMetric: 'patient reaches publish',
}
```

Packets are rejected when they have duplicate IDs, missing dependencies, missing
required fields, or dependency cycles. Ready work is computed from completed packet
IDs. Reports are deterministic and print `PROVEN` separately from `NOT PROVEN`.

## Parallel lanes

- **Product**: launch journey, onboarding, pricing, and customer evidence.
- **Core**: grammar, replay, persistence, convergence, and performance.
- **Surface**: canvas, graph, motion, history, preview, and responsive face.
- **Adapter**: import, emit, publish, and brownfield patient fixtures.
- **Agent**: proposal prompts, typed diffs, refusal quality, and repair loops.
- **Evidence**: browser journeys, screenshots, benchmarks, and regression corpus.
- **Growth**: landing page, signup, activation, sharing, and return loop.
- **Factory**: packet validation, reports, registers, and gate maintenance.

Agents own packet boundaries and declared files. They do not wait on unfinished code;
they consume fixtures and contracts. Shared authority files are changed sequentially.

## Four-week execution

### Week 1 — freeze the wedge

Select one persona, one import path, one template family, one publish target, and one
activation event. Remove work that does not improve the launch loop or its proof.

### Week 2 — prove the loop

Prompt/import -> running preview -> point/wire/motion edit -> typed proposal -> accept or
refuse -> undo/branch -> publish -> reopen. Every step needs a gate or named refusal.

### Week 3 — run the farm

Build templates, patient fixtures, proposal evaluations, browser evidence, and launch
content in parallel. Merge only through contracts. Keep the human focused on face,
product decisions, and customer evidence.

### Week 4 — launch and learn

Stop opening venues. Fix onboarding, publish reliability, visual defects, latency,
and signup friction. Run real user sessions. Publish the gate ledger and the honest
`NOT PROVEN` list.

## Quality and business objective

Optimize lexicographically. Correctness failures are launch blockers; polish cannot
compensate for them.

1. **Trust loss**: corruption, silent mutation, lost history, unnamed refusal.
2. **Loop loss**: time to first running preview and first published artifact.
3. **Quality loss**: visual, responsive, and functional defects in the artifact.
4. **Factory loss**: blocked agents, duplicate work, scope drift, and unverifiable output.
5. **Growth loss**: signup abandonment, failed activation, no sharing, and no return.

The launch must also report the business loop: time to useful preview, time to publish,
return-to-review rate, accepted-proposal rate, repair time after refusal, artifact-share
rate, cost per completed artifact, and gross-margin risk. Unknown values are `NOT PROVEN`,
not optimistic assumptions.

The primary activation event is **a user publishes a working artifact they would show
someone**. Account creation, prompt submission, and generated LOC are not activation.

## Agent roles

- **Vision** checks scope against the launch claim and refuses interesting drift.
- **Scholar** discovers existing laws, patterns, fixtures, and prior failures.
- **Planner** creates a packet with a contract, refusal cases, and gate.
- **Builder** implements only that packet.
- **Adversary** attacks reload, undo, invalid input, responsive layout, and partial failure.
- **Critic** judges comprehension, quality, and willingness to return.
- **Reporter** records paths, evidence, gaps, and the next unlock.

DeepSeek V4 Flash is a replaceable builder. It is not the source of truth, product
decisions, or correctness. The packet, typed boundaries, and gates are the control loop.

## Launch report

Every day reports:

- packets green, blocked, refused, and ready;
- evidence produced and claims still `NOT PROVEN`;
- time to first preview and publish;
- proposal acceptance and refusal rates;
- signup, activation, publish, share, and return counts;
- the single highest-leverage next packet.

No dashboard is required for this launch. The packet files, `tasks/state.json`,
`tasks/session.log`, `tasks/SESSION.json`, and `verify.sh` are the durable report.

## Explicitly deferred

No multiplayer presence, accounts and billing platform, plugin marketplace, arbitrary
backend runtime, public relay, model fine-tuning, or new canonical DSL is required to
launch the loop. Build those only after user evidence earns them.
