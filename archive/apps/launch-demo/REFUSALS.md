# launch checkpoint refusals — the §191 journey, and what it refuses

The falsifiable claim (openspec/changes/product-horizon, launch checkpoint):
**one user completes prompt/import → edit → agent → history → publish on one
document, and the journey's own log is readable as history — every version
folds to the log prefix it was committed from, reads never move the DAG, and
undo/redo restore exactly those heads.** A refused act appends zero bytes,
names the construct, and the journey continues on the log as it stands
(launch-loop law, unchanged).

The list below is the complete set this demo recognizes; nothing else is
refused by name.

| Construct | Refusal |
|---|---|
| A prompt the tape has no entry for (and no API key is present) | `golem_no_tape` (journey acquire) |
| A source id with no registry entry | `unregistered_source` (registry law) |
| A registered source with no importer | `no_importer` (registry law) |
| A proposal the grammar refuses against the current state | `invalid_op` (journey propose) |
| Any fold the core's grammar refuses (wire cycle, self wire, orphan wire) | the core's named grammar refusal (`self_wire`, `orphan_wire`, `duplicate_wire`, ...) |
| A corrupt stored artifact at reopen — bad magic or short header | `publish_invalid_header` |
| A corrupt stored artifact at reopen — a manifest that overruns the bytes | `publish_truncated` |
| A corrupt stored artifact at reopen — manifest that is not a manifest | `publish_invalid_manifest` |
| A corrupt stored artifact at reopen — trailing bytes past the last asset | `publish_unexpected_bytes` |
| A stored artifact whose log is not pinned by its manifest fingerprint (a pre-rung-10 artifact, or a drifted one) | `publish_fingerprint_mismatch` (rung-10 pin law) |
| A `state_at` read on a version the DAG does not hold | the seam's `Unknown version` error, surfaced as `null` — the read never throws |
| The journey's final store write is rejected (disk full, quota, io failure) | `persist_failed` (journey persist) — the in-memory log stays authoritative, the store keeps its last settled snapshot, the next attempt retries |
| Any thrown error inside the checkpoint | `unexpected` — rendered by name; an uncaught throw is a contract breach, not a demo behavior |

## What this demo is

- One checkpoint: the browser calls the same `runCheckpoint` the gate tests
  (`ts/test-launch-checkpoint.ts`) — no second model of the document anywhere
  on the page.
- One history: the branch rows are a read of the journey's own log through
  the core's coalesce → DAG seams; `state_at` folds prior heads without
  moving the DAG, exactly as the gate asserts.
- One artifact: publish bytes come from the journey's deterministic publish;
  the green "reopened: same document" line is state equality between the
  artifact fold and the journey's log fold — not an assertion.
- The checkpoint checks row renders the same booleans the gate asserts;
  `PROVED`/`NOT PROVEN` is the gate's honesty, not a self-certified face.

## What this demo is not

- Not the visual verdict. The face is the user's (CLAUDE.md §5, §9).
- Not a latency claim. The checkpoint proves integrity, not time-to-preview
  or time-to-publish.
- Not a live-API leg. No API key ships; golem runs the frozen tape.
- Not motion, not a server, not accounts. Those rungs own their verbs.

## NOT PROVEN

- The visual verdict — the user's, per Face Law; nothing here self-certifies.
- The live-API propose leg — tape only in this demo.
- Anything the session's browser probe could not assert — the probe's
  findings are recorded as session evidence, and what it could not reach
  stays listed here.
