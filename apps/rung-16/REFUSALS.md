# rung 16 — the hardware venue: refusals (named, never guessed)

`apps/rung-16/` is the freeze lane (openspec/changes/venues, specs/hardware/
spec.md). The venue opens only when the freeze suite passes — the freeze is a
named property test, never a date. A refused act appends zero bytes and names
the construct; the document stays valid and replayable.

| Construct | Refusal | Where it fires |
|---|---|---|
| A build before the freeze suite passes | `venue16_not_frozen` | `freeze.ts buildForDevice` — the freeze (format + replay + corpus, ONE suite) failed; the venue stays a spec and says so |
| A device that must add a node kind | `venue16_schema_edit` | `freeze.ts deviceAddKind` — the device lost the boundary; zero bytes |
| A device holding a second model | `venue16_second_model` | by construction — the emission is a pure projection of the fold of the very log the device speaks; nothing else is held |
| Emitted device data that is not a projection of the folded state | `venue16_emission_drift` | `freeze.ts emitDeviceData` — a device claim that drifted from fold(log) refuses by name, zero bytes |

## The round trip (the gate list)

1. The freeze suite measures format version (the v0.1.0 corpus parses
   losslessly under the strict seam at every release boundary), replay
   determinism (`replay(shuffle(events)) == replay(events)` over seeded
   field-disjoint sweeps, plus reload byte-identity over the corpus), and
   the corpus (the named fixture set in `fixtures/`) asserting byte-identical
   state — all three as ONE named property test.
2. After the freeze: emitted device data is deterministic (identical state ->
   identical bytes, twice) and a projection of the folded state.
3. Every refusal above is enforced by name and byte-neutral.
4. A reload replays byte-identically and boots clean (T23) over the corpus.

## NOT PROVEN (named, said so)

- Physical embodiment — no device exists; the freeze gates the venue, the
  user verdicts the surface.
- Real device corpora — the corpus is the named fixture set on disk, not a
  factory floor.
- Same-field shuffle convergence — the shuffle law holds for field-disjoint
  writes; same-field conflicts are LWW (the merge law's domain).

## NOT BUILT (named, said so)

- The device emission slices (venue 16.2's rung shape) — they open only
  after the freeze passes; until then this venue is a spec that refuses to
  build (`venue16_not_frozen`).
- Any served face for venue 16 — there is none until the freeze passes; the
  first artifact is the device emission, and it must wait for this gate.
