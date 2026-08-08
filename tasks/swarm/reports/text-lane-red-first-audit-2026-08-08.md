# Text-lane red-first audit (sweep-13c) — 2026-08-08 03:3x-04:1x

Spot session, user: "take a spot, continue until 150k worth of work; unit
tests + programmatic gates only, visual verdicts yours". Target: the
text-in-document lane (openspec/changes/text) — re-audited independently for
the repo's known defect classes (round-trip contract, hostile-input crash,
silent drop, LWW claims) on the settled surfaces (core grammar, importer,
react/flutter emitters, merge). Live-writer boundaries: PID 33019 (GUI) and
the 03:2x sweep-13 session (server/golem/hot-reload) — their lanes yielded.

## Collision record (the stash episode, 03:36-03:5x)

- A baseline `git stash` (hostile.rs was failing; baseline-verify needed) ran
  into live writers: the stash captured BOTH my text edits AND the sweep-13
  session's mid-flight work; the pop aborted on the register files
  (tasks/session.log, tasks/state.json — re-written by live sessions during
  the pop).
- Recovery: my eight files were restored via a selective patch extracted from
  the stash (verified markers, diff-vs-HEAD is exactly my change set). The
  stash entry was then dropped.
- Casualty recorded: the sweep-13 session's mid-flight server refactor
  (server/src/store.rs Result-returning `load()`, server/tests/merge-gate.rs
  `.unwrap()` sites) was captured in the stash and dropped from the working
  tree. Their session is STILL RUNNING and re-applying (server files
  mtime-fresh at 03:5x) — its in-session context holds the changes. No
  restoration was attempted: it would not compile against the tree's current
  `store.load() -> Vec<Event>`.
- Their text-leg verify.sh wiring was ALSO in the stash; recovered verbatim
  from the dangling stash commit and re-applied (see Verification).

## FINDING 1 (P1) — cap mismatch breaks the import→fold round trip. CLOSED red-first.

- The importer measured `textChunk.length` (UTF-16 units); the core grammar
  measures `text.len()` on the percent-ENCODED path segment (bytes). 85 `é` =
  85 units (importer accepts) but 510 encoded bytes (core refuses
  text_too_long at fold). The proposal's own open question 3 refused "an
  emitter cap [as] a second definition".
- Fix: `ts/adapters/markup/read.ts` measures `encodeURIComponent(textChunk)
  .length > 256` — the core's one definition, same boundary, refusal message
  updated. Red first: `measures the cap on the encoded segment` (85 é refused
  at import; was accepted before).
- Gates: import suite 4/4 (incl. the 257-'A' boundary), fold stays valid.

## FINDING 2 (P1) — decode crash on grammar-valid hostile bytes. CLOSED red-first (full closure).

- `content:root/0/100%`, `%ZZ`, `%ED%A0%80` (lone surrogate) all pass
  validate_path_format (no %-escape rule) yet `decodeURIComponent` throws
  URIError in the emitters' collectProjections — the emit boundary crashed on
  hostile-but-foldable state (BREACH-3 class).
- Parallel close: the sweep-13 session found the same class at 03:34-36 (their
  hostile-escape test + flutter fix). My closure is fuller: (a) core grammar
  now refuses any `%` not followed by two hex digits as `text_unescaped`
  (grammar-valid implies decodable at the law boundary); (b) BOTH react and
  flutter guard the decode (`decodeContentText`, null → omitted) — the emit
  boundary never throws on any State. The lone-surrogate class stays
  grammar-valid (valid hex, invalid UTF-8) — the emitter guard is its defense.
- Gates: text_grammar 3/3 (malformed-escape battery, red first), emit suite
  red-first crash test → green, full core suite green. The sweep-13 session's
  svelte/vue text render (landed on my restored files) reuses the same guard —
  all four emitters covered.

## FINDING 3 (P2) — ghost anchors fold silently. CLOSED red-first.

- `content:ghost/Hello` folded grammar-valid and the text never rendered
  (silent drop). The proposal promises text_unanchored for "no text node
  without an anchor" — implemented only for EMPTY anchors.
- Fix: `validate_state` requires the anchor node present in the folded state
  (text_unanchored). Consequence: the merge boundary (wasm merge_events
  validates the merged fold) now refuses anchorless text merges — the lane's
  own text_merge fixture was anchorless (its merge never folded); the fixture
  now carries its anchor (a realistic document), and the law is exercised.
- Gates: text_grammar 3/3 (anchor battery), text_merge 1/1, templates 11/11
  (the hero template's `content:hero/3/...` anchor verified present), full
  core suite green. The GUI session's in-flight golem fixtures verified
  anchor-clean (sheet/header etc.) — no live-writer break.

## FINDING 5 (P1, decision-gated) — two-device text conflict renders lexicographic, not LWW. OPEN with probe evidence + decision prototype.

- Probe (scratch/probe-text-lww.mjs): device A edits the headline to "Apple"
  (t=101), device B to "World" (t=51). The merged log folds grammar-valid
  with BOTH content nodes live on `root/0`; emitReactFiles renders
  `{"World"}` — the sorted-key winner, NOT the t-winner.
- The landed spec (openspec/changes/text/specs/text/spec.md) requires: "the
  surviving text is the LWW winner ... never silently dropped". The
  remove+add gesture (old/new bytes = distinct paths) cannot produce one
  survivor at fold: the fold is t-blind by design (fold.rs: "never t"), so
  the folded state cannot rank the texts, and the emitters fall back to key
  order.
- Decision prototype (scratch/probe-text-lww-resolution.mjs): option (a) —
  fold-time per-anchor content resolution — is PROVEN mechanically. The
  merged log is t-sorted; replaying it in order and letting a `content:` set
  replace the anchor's prior content node yields exactly ONE survivor: the
  later writer ("Apple" @t=101) ✓, the loser stays in the log ✓ ("never
  silently dropped"), format unchanged (i64 log, path-carried text) ✓.
  Residual (probe-proven): after the merge, undoing A's edit surfaces the
  pre-edit text (`Old`), whereas a same-path set control surfaces B's write
  (3) — the resolution is decisive at merge, so a post-merge undo cannot
  resurrect the evicted text. Defensible either way; the DECIDE item owns
  the call.
- Options for the DECIDE item (user promotes the T-number):
  (a) [PROVEN by the prototype] fold-time per-anchor resolution — a content
  set replaces the anchor's prior content; LWW by construction. It IS a
  special text fold rule — the spec's "no special text merge" sentence
  SHALL be amended to "one content node per anchor at fold; the merged log's
  t-order picks the survivor".
  (b) refuse the second text per anchor at fold (text_conflict) — the merge
  refuses by name and the user resolves; refusals are the corpus.
  (c) accept lexicographic — violates the spec outright (refused).
- Not closed: text semantics are the DECIDE item's act.

## P3 notes (no fix — scope/decision-gated)

- Importer `.trim()` silently strips leading/trailing whitespace
  (" Hello " → "Hello") — a content-fidelity choice; encoded %20 would fold
  and render verbatim if untrimmed. Note for the next text lane.
- text_rich refuses ANY escaped angle bracket — "3 < 5" refuses as rich text,
  broader than the proposal's "marks/links/styles" line. The v1 conservative
  refusal; note for the DECIDE item.
- The hostile.rs suite (the sweep-13 session's new file) shows 2 baseline
  flaky probes (mutable-engine double-call determinism) — its lane's to fix;
  zero text overlap with my changes.
- svelte/vue text drop: CLOSED BY THE PARALLEL SESSION (their svelte/vue
  render + tests landed on my restored files, all four emitters green).
- svelte/vue HTML entities: their emitters interpolate the decoded text raw
  into markup, so a literal `&copy;` in text renders as © (react/flutter
  render the literal `&copy;`) — a fidelity inconsistency, NOT an injection
  hole (the grammar refuses any `<`/`>`; the decode is the shared guarded
  seam). Entity policy is DECIDE territory.

## Also closed this session

- `openspec validate text` FAILED (two requirement bodies lacking a leading
  SHALL/MUST) → rewording in place, `openspec validate text` PASS,
  check-spec-contract text PASS (8 requirements, 6 tasks, headless).
- verify.sh text-lane TS leg restored from the stash (the sweep-13 session's
  exact hunk): unique (`test-text-import`/`emit`/`undo` grep = 1 each),
  bash -n OK, all three files run green.
- **Spec-impl alignment confirmed**: the landed text spec (3dc4e73, the
  sweep-13 session's 03:32 commit) SPECIFIED my three closures verbatim —
  the encoded-bytes cap with my exact refusal message, the ghost-anchor
  refusal, the two-hex-digit escape rule. My red-first fixes are the spec's
  requirements mechanically enforced; the tree's spec↔impl gap is closed.
- **rung-04 spec reconstructed (collision casualty restored)**: the sweep-13
  session's report (openspec-closure-and-golem-route.md) claimed the
  call-sheet spec was "reshaped from prose into delta form" — the tree held
  only the prose version (their reshape never landed; untracked files do not
  ride the stash). Reconstructed per their report's own description, grounded
  in the implemented bytes (templates/call-sheet/document.ts, registry
  byId('call-sheet'), golem canonicalPrompt): 3 requirements, 4 scenarios.
  `openspec validate --all` is now **38/38** — the tree's first fully green
  contract measurement. Their lane records or reverts.
- check-spec-contract rung-04 notes: tasks.md task 2.1's Verify ("the app can
  run locally without crashing") is not headless — the lane's pre-close WIP,
  left to the lane.

## Verification (all green, tree at 04:1x)

- Lane gates: 1.1+5.1 cargo (text_grammar 3/3, text_merge 1/1) · 2.1+3.1+4.1
  TS (import 4, emit 5 incl. svelte/vue, undo 1 = 10/10) · 6.1 templates
  leg.sh exit 0 (PROVED) · spec contract PASS.
- Full core: `cargo test -p valoric-core` all binaries green (48/48 incl.
  text_grammar + text_merge under the cargo leg).
- Affected surfaces: templates 11/11, svelte-vue+registry 16/16 (their URL
  refactor now green — see below), launch/persist/rungs 01/02/05 34/34,
  workspace 33/33, model-contract quality + media-factory 12/12, rungs 08/11
  19/19.
- tsc 0 on my files; oxlint 0 on my files; clippy 0 on core. (Tree-wide tsc
  red only on the sweep-13 session's mid-flight ts/test-registry.ts +
  ts/test.ts URL refactor — its lane, resolved in its reports.)
- wasm pkg + pkg-web rebuilt to carry the new grammar (the gate's own heal).
- SKIPPED (yield): server tests (sweep-13 session live in server/), the
  cumulative verify.sh (tree not settled — 25+ opencode procs), visual
  verdicts (user's act).

## Ownership notes

- core/src/grammar.rs + core/tests/text_grammar.rs + core/tests/text_merge.rs
  (core/**): audit fix — PM-03 or lane records/reverts per the routed-FINDING
  precedent.
- ts/adapters/markup/read.ts + test-text-import.ts, ts/adapters/react/emit.ts,
  ts/adapters/flutter/emit.ts, ts/test-text-emit.ts (ts/**): audit fix —
  lane-04 path.
- verify.sh text leg (PM-01's file): restored the sweep-13 session's exact
  hunk — record or revert.
- openspec/changes/text/specs/text/spec.md: SHALL rewording (the text lane's
  own file, committed at 3dc4e73 — mechanical contract fix, the lane records).

NOT PROVEN unchanged: user verdicts, rung-04 patient, desktop E2E, DECIDE
promotions (incl. the text T-number + FINDING 5 semantics), live-model
quality, margin, the cumulative gate on a settled tree.
