# Proposal: launch-loop — the journey becomes a typed packet

> **Status:** proposed 2026-08-07.
> **Release:** launch horizon (DOCS/LAUNCH-FACTORY.md) — the launch claim's
> last unbuilt leg; the NOT PROVEN line this packet strikes is in `verify.sh`.
> **Language:** TypeScript only — T1 agreed.
> **Depends on:** rungs 01–03 (closed), registry + importers (closed), golem
> (closed), publish (closed), persist (closed), protocol DSL (closed).

## Why

The launch claim (LAUNCH-FACTORY.md): **a person imports or describes a page,
edits the running result, and publishes it without a handoff.** Every piece of
that sentence is already green in the tree — importers, golem proposals,
deterministic emit, the publish artifact, persistence — but nothing walks the
whole journey as one typed packet. `verify.sh` prints the gap today:

> Launch loop: import/prompt -> edit -> preview -> proposal -> publish ->
> reopen is NOT PROVEN — the launch claim has no packet-built journey yet.

This change builds the journey. It composes existing seams; it adds no new
bridge, no new store, no new language. The journey is an orchestration of
proven parts, and the orchestration itself is gated.

## What it is

`ts/launch.ts` — one typed function, `runJourney(input): Promise<JourneyReport>`,
walking eight steps. Every step either proves or refuses by name; a refused
step appends zero bytes.

1. **acquire** — a prompt goes through golem (`propose`; the frozen tape when
   no API key is present); a source goes through the registry's `importSource`.
   Writes are journaled `w:"golem"` / `w:"import"`.
2. **fold** — the log folds and passes the grammar gate (`validateState` is
   null).
3. **preview** — the folded state emits deterministic React files
   (`emitReactFiles`); identical input → identical bytes, proven twice.
4. **edit** — one human gesture (a set/move on an existing node) journals
   `w:"human"` through the same LogEngine; the edit is undoable.
5. **propose** — golem diffs the post-edit state against the current state
   and produces a typed Op; the op is validated against the state before
   anything is appended.
6. **accept | refuse** — an accepted proposal journals `w:"golem"`; a refused
   one changes no byte and the report names the refusal.
7. **publish** — `createPublishArtifact` packs the log and assets;
   identical inputs → identical bytes.
8. **reopen** — `unpackPublishArtifact` unpacks; the log folds to the same
   state the journey published from.

The clock is supplied, never read (`surface.rs` law). `runJourney` is async
only because golem's live leg is; with the tape and a memory store the whole
journey is deterministic and testable under node.

## What it refuses

- **No bridge**: the journey uses the typed surface (`ts/index.ts`), the
  registry, and the publish seam — nothing new that crosses a boundary the
  tree already names.
- **No second document**: the journey holds one log, one fold; preview,
  proposal, publish, and reopen all read the same bytes.
- **A refused proposal is not a failure of the journey** — it is a named
  step outcome; the journey continues and the report records it.
- **The clock is never read**: `runJourney` takes `clock` as input.
- **No wall-clock claim**: time-to-preview/publish metrics are NOT PROVEN;
  the report proves journey *integrity*, not latency.

## The gate that matters (red-first)

`node --experimental-strip-types --test ts/test-launch.ts` fails red first,
then proves: prompt and source journeys walk all eight steps; the refused
proposal changes zero bytes and is named; publish/reopen folds to the same
state; the demo app builds, serves, and is probed in a real browser as
session evidence.

## Open questions

None. The journey is specified below; the demo's visual verdict is the
user's (Face Law).

## What closes it

1. `ts/launch.ts` ships the typed journey with named refusals at every step.
2. `ts/test-launch.ts` is the red-first gate: prompt leg, source leg, edit
   leg, refuse leg, publish/reopen leg — all deterministic under node.
3. `apps/launch/` ships a served demo (prompt → preview → publish → reopen)
   with a build script, host page, and refusal list; the browser probe is
   session evidence, the verdict the user's.
4. `verify.sh` wires the leg and prints `PROVED: launch loop —`; the old
   launch-loop NOT PROVEN line is replaced by the narrower gaps the run
   honestly still has.
