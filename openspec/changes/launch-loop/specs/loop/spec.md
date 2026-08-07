# Spec: launch-loop — the journey round trip

The falsifiable claim: **a person imports or describes a page, edits the
running result, and publishes it without a handoff — and the journey is one
typed packet in which every step either proves or refuses by name.** No
bridge, no second document, no clock read anywhere in the loop.

## 1. The journey module (`ts/launch.ts`)

GIVEN a `JourneyInput` (a project id, a source, a target, a store, and a
supplied clock), WHEN `runJourney(input)` runs, THEN it returns a
`JourneyReport` whose steps are each `{ proven: boolean, refusal: Refusal |
null, detail: string }`, and whose final `log` is canonical NDJSON.

- The input's source is either `{ kind: 'prompt', text }` (golem propose;
  the frozen tape when no API key is present) or `{ kind: 'source',
  registryId, text, rootPath }` (registry `importSource` dispatch).
- The target is a registry id with an implemented emitter; the default and
  only tested target for the demo is `react`.
- `runJourney` never reads the wall clock; the caller supplies `clock`.
- A refused step appends zero bytes and the report names the refusal; the
  journey continues to the next step.
- The store is the `PersistIo` seam (`ts/persist.ts`): memory in tests,
  localStorage in the demo.

## 2. The eight steps

1. **acquire** — GIVEN a prompt, WHEN golem proposes, THEN the proposal's
   events journal `w:"golem"` (or the tape's). GIVEN a source, WHEN the
   registry imports it, THEN the events journal `w:"import"` and the plan's
   refusals are recorded in the step detail. An unregistered source or a
   missing importer is `unregistered_source` / `no_importer`, zero bytes.
2. **fold** — GIVEN the acquired log, WHEN it folds, THEN `validateState` is
   null and the step records the node count.
3. **preview** — GIVEN the folded state, WHEN `emitReactFiles` runs, THEN it
   emits one deterministic file per node path; the step records the file
   count and byte length.
4. **edit** — GIVEN a human edit (a set on an existing node), WHEN it
   journals, THEN the event carries `w:"human"`, the edit is undoable, and
   the step records the path and the resulting count.
5. **propose** — GIVEN the post-edit state, WHEN golem diffs it against the
   current state, THEN the typed Op is validated against the state before
   anything is appended (`validateOpAgainstState`); an invalid op is refused
   by name, zero bytes.
6. **accept | refuse** — GIVEN a valid proposal, WHEN accepted, THEN it
   journals `w:"golem"` and the step records the op id. GIVEN a proposal the
   journey refuses (invalid op, no tape entry, live API failure), THEN no
   byte changes and the step names the refusal; the journey continues.
7. **publish** — GIVEN the final log and zero assets, WHEN
   `createPublishArtifact` runs, THEN identical inputs produce identical
   bytes (proven twice) and the step records the artifact byte length.
8. **reopen** — GIVEN the artifact, WHEN `unpackPublishArtifact` runs and
   the unpacked log folds, THEN the folded state equals the state the
   journey published from, and the step records the event count.

## 3. The red-first gate (`ts/test-launch.ts`)

GIVEN the journey module does not exist yet, WHEN the gate file is written,
THEN it fails red. WHEN the module lands, THEN the gate proves, under node
with a memory store and the frozen tape:

- the **prompt leg**: the counter prompt walks all eight steps, preview
  files are deterministic, publish/reopen folds to the same state;
- the **source leg**: a `.svelte` fixture (the registry's own fixture) walks
  the same journey with `w:"import"` writes;
- the **edit leg**: the human edit journals `w:"human"` and is undoable;
- the **refuse leg**: a refused proposal changes zero bytes and is named;
- the **store leg**: the journey's log survives a save/reopen through the
  same `PersistIo` it wrote.

## 4. The served demo (`apps/launch/`)

GIVEN the built demo (host page, build script, refusal list), WHEN it
serves, THEN a prompt box walks a real browser through prompt → preview →
publish → reopen, probed by `data-path` in the mounted DOM; the browser
probe is session evidence and the visual verdict stays the user's.

- The demo emits through the same journey module the gate tests; it holds
  no second model of the document.
- `apps/launch/REFUSALS.md` names every refusal the demo's journey can hit
  and what zero bytes means in each case.
