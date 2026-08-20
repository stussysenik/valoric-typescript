# Direct-creation review packet — haxe-unification 1.5

What this packet is: the first direct-creation benchmark — one document walked
through the workspace seam's own settle path in the first-time-builder order
(create a component, connect it, change layout, undo it, publish offline),
measured per verb, published offline, and recorded here. This packet is
EVIDENCE FOR THE USER. It does not judge itself.

## Verdict

- Mechanical: MECHANICAL PASS (five verbs land, undo is a DAG read — the log
  keeps every event, redo stays available — the emit is deterministic, the
  pack carries the log byte-identical with its fingerprint pinned)
- Visual: NOT PROVEN — the user's act (Face Law §9.1). This packet never
  certifies it.

## Evidence

- Gate line: `Direct Create: <N> events / <M> ops, create <ms>ms, connect
  <ms>ms, layout <ms>ms, undo <ms>ms, publish <ms>ms, fingerprint <F>` —
  recorded verbatim in `packet.json` and in `scratch/gate/direct-create.out`
- Face: `app.jsx` + the component files under `app/` — the emitted surface of
  the undone view, deterministic (two emits are byte-identical)
- Offline: the whole cycle is local computation — fold, emit, pack, unpack.
  Zero network primitives in the seam path.
- Refusals: none in this journey — the 1.4 gate owns refusal coverage
  (unknown commands and paths refuse by name before append)

## How to open it

Serve this directory statically (`python3 -m http.server` here) and open
`app.jsx`'s rendered output, or read the emitted source directly — the face
carries `data-path` on every node, so the document identity survives the emit.

## NOT PROVEN — the user's verdict (Face Law §9.1)

- visual quality of the served face is the user's
- "without requiring documentation" is a UX property only the user can
  measure — the benchmark proves the mechanics, not the learnability
- the same cycle on the pinned Haxe face is unmeasured — 1.3 proved the
  counter press; the workbench's own creation gestures beyond it are the
  ongoing work, and this repo's face runs headless

- [ ] Visual quality of the direct-created face
- [ ] Does the cycle read as direct to a first-time builder, no docs?
- [ ] The identical cycle through the Haxe workbench (later lane)
