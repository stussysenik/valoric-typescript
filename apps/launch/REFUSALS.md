# launch-loop refusals — the journey goes live, and what it refuses

The falsifiable claim (openspec/changes/launch-loop/specs/loop/spec.md §4):
**a person describes a page in a real browser, the journey walks prompt →
preview → publish → reopen on one document, and every step either proves or
refuses by name.** The preview DOM is a read of `fold(events)` — nodes carry
`data-path`, never a copy held in component state. A refused act appends zero
bytes, names the construct, and the page keeps running.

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
| A project whose document carries no version when the pack runs | `publish_version_not_document_data` (rung-10; the journey journals `meta/version`, so the demo refuses only for a foreign document) |
| A corrupt stored log at boot | the named refusal of the first refusing op; the valid prefix boots, the log is byte-neutral (T23); a corrupt complete line refuses `corrupt_log_line` at the load boundary — zero bytes, boot never throws |
| A click in the preview on a node with no active wire from it | `rung02_unwired_click` (wire-verb law, unchanged) |
| A click on a wired node whose document carries no click expression | `launch_no_click_expr` |
| A click the core refuses to evaluate | `launch_click_eval` — the readback names it, never a throw |
| Any thrown error inside the journey | `unexpected` — rendered by name; an uncaught throw is a contract breach, not a demo behavior |

## What this demo is

- One journey: the browser calls the same `runJourney` the gate tests — no
  second model of the document anywhere on the page.
- One read: the preview folds the journey's own canonical log (`fold(events)`
  → DOM with `data-path` and the same integer geometry). No `useState` copy
  of the state.
- One wire verb: a click on a preview node journals ONE `w:"human"` gesture
  through the same LogEngine append path the journey used (wire-click,
  rung-02), gated by `validateOpAgainstState` before any byte changes.
- One artifact: publish bytes live in `localStorage` (`valoric:launch:artifact`,
  base64); on reload the demo unpacks, folds, and shows a green
  "reopened: same document" line only when the store's fold equals the
  artifact's fold — state equality, not an assertion.
- The emitted React files are evidence, not claims: the artifact manifest
  lists them with byte lengths and the demo shows their source.

## What this demo is not

- Not the visual verdict. The face is the user's (CLAUDE.md §5, §9).
- Not a latency claim. The journey proves integrity, not time-to-preview or
  time-to-publish (spec §1: the clock is supplied, never read).
- Not a live-API leg. No API key ships; golem runs the frozen tape.
- Not an emitted-tree mount: the emitted `.jsx` files are produced and
  shown, but this slice has no in-browser JSX compiler, so the DOM is the
  faithful fold render, not the mounted emitted modules.
- Not motion, not a server, not accounts. Those rungs own their verbs.

## NOT PROVEN

- The visual verdict — the user's, per Face Law; nothing here self-certifies.
- Time-to-preview / time-to-publish — the report proves byte integrity only.
- Emitted-tree mounting — the fold render is probed; mounting the emitted
  modules is the next slice (needs a runtime JSX transform).
- The live-API propose leg — tape only in this demo.
- Anything the session's browser probe could not assert — the probe's
  findings are recorded as session evidence, and what it could not reach
  stays listed here.
