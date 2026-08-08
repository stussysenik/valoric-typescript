# Spot: the army's four-series contract sweep (read-only, 2026-08-08 15:2x-15:4x)

Session: "take a spot, continue until 150k worth of work; unit tests +
programmatic gates are the user's acts; hard barrier 150-200k". The 14:5x
dispatch's parallel writers claimed every implementation lane of the four
series (edit 02-08, read, projections, rules) 15:09-15:24 — per T38 §1.3 I
wrote ZERO product bytes and swept the landed bytes against the waves' own
task gates instead. This report is the contract half of the
spot-army-lane-battery report; the two are complementary (that one ran the
army's suites, this one checks the spec/task contracts and the seams).

## Verified green (static, no suite run)

1. **Waves' 1.1 proposal gates** (the spec-writer never ran them):
   edit (edit_not_document_event + partition by file), read
   (read_second_history ×1 + rejection rate ×2), projections
   (projection_silent_drop + 50k LOC), rules (rules_no_format_break +
   expr ×16) — all grep PASS.
2. **Waves' 1.2 gate**: every spec.md across all four series carries a
   "round trip" clause — PASS, 0 missing.
3. **openspec validate --all: 42/42 PASS** (the four new changes validate;
   the tree's contract measurement is fully green).
4. **check-spec-contract 4/4 PASS**: edit 15 requirements / 25 tasks,
   read 6/10, projections 9/13, rules 6/10 — all headless gates.
5. **Refusal vocabulary — spec table vs module, all landed lanes**:
   - edit-inspector: edit_inspector_not_editable / edit_inspector_out_of_bounds — exact
   - edit-layers: edit_layers_has_children / edit_layers_out_of_range — exact
   - edit-graph: edit_graph_malformed_endpoint / edit_graph_no_wire_slot / edit_graph_self_wire — exact
   - edit-timeline: edit_timeline_bad_time / edit_timeline_has_keyframes / edit_timeline_missing_time — exact
   - edit-motion: edit_motion_bad_speed / edit_motion_scrub_out_of_range — exact
   - edit-undo: edit_undo_empty — exact
   - read-timing: read_timing_unanalyzable + read_invented_metric + read_second_history — exact
   - read-golem: read_golem_count_mismatch + read_golem_unanalyzable + the two lint refusals — exact
   - projections svelte/vue: import_unmappable + projection_silent_drop + projection_too_large — exact
6. **Test files name their lanes** (2.1/3.1/4.1 gates): all 13 landed
   test files PASS.
7. **Module refusal gates** (2.3/3.3/4.3): all modules carry their
   named refusals; commands.ts carries edit.undo (3 hits) — task 8.3
   grep gate holds.
8. **Seam discipline** (the lane laws, read-only):
   - edit-timeline imports rulerEnd from timeline.ts and journals t_key
     (the explicit-time law, T5) — the ruler law is the seam's, never
     re-derived.
   - edit-motion imports CLOCK_PATH + clockFields from play.ts and the
     speed set is the closed [250, 500, 1000, 2000] millis-per-second
     spelling the spec's "one spelling, stated in the lane module"
     demands.
   - edit-graph parses both endpoints through the single parseEndpoint
     (graph.ts) — one parser, pin-to-pin.
   - edit-direct reuses the Gesture seam's Append shape and rounds at
     the boundary; the ≤100ms claim is a number in the test, not a
     slogan.
   - edit-undo routes by name to history.ts's HistoryApi (no second DAG
     walk) and refuses edit_undo_empty as a silent console.warn, zero
     bytes.
9. **bash -n**: templates/design-lint.sh, night.sh, templates/leg.sh all
   parse.
10. **Class greps on landed files — all safe**:
    - edit-graph.ts:46 parseInt on a `^box-(\d+)$` ANCHORED capture —
      not the rung-09 canonical-digits class (full-string digits by
      construction).
    - tokens/import.ts:68 Number.parseInt on HEX6 = `/^#?([0-9a-fA-F]{6})$/`
      anchored — same law.
    - read-timing.ts:66 / read-golem.ts:69 / rules.ts:63 `catch {}` —
      each rethrows a NAMED refusal (read_timing_unanalyzable /
      read_golem_unanalyzable / rules_layout_unreadable), never an
      empty swallow.
    - No CWD-relative readFileSync in the landed readers (the sweep-10
      class, URL-absolute held).

## Recorded, not fixed (army's live lanes — zero bytes by me)

- **FINDING A (cross-lane, the wiring lane's act)**: commands.ts
  renamed the registry ids 'undo'/'redo' → 'edit.undo'/'edit.redo'
  (task 8.3's grep gate), but shell.ts:1567-1568 still binds the chord
  map `'cmd+z': 'undo'` / `'cmd+shift+z': 'redo'` — tsc errors TS2322
  at both sites. The wiring lane (9.1: "the ⌘Z/⇧⌘Z chords") owns
  shell.ts and must re-point the chords to the renamed ids. pnpm check
  reds until then.
- **FINDING B (their test file, one-token)**: ts/layout/test-rules.ts:115
  `if (read.kind !== 'value')` after `assert.equal(read.kind, 'refusal')`
  — TS narrows and flags TS2367 no-overlap; the guard is dead after the
  assert. The RULES lane's file (live 15:23).
- **FINDING C (their module, one-token)**: ts/layout/rules.ts:46
  `readLayoutRule(state, path, clock)` — `clock` unused (TS6133); the
  determinism law reads at clock 0 and 1, so the parameter is
  vestigial. The RULES lane's file (live 15:16).
- **FINDING D (spec drift, tokens lane)**: the tokens module carries
  three refusal names absent from the spec's refusal table —
  import_token_out_of_range, import_token_unknown_kind,
  import_token_unreadable (grep 0 hits in
  specs/import-tokens/spec.md). The spec table names only
  import_token_non_integer + import_token_unpackable + the shared
  projection_* set. Either the spec's table widens or the module's
  names narrow; check-spec-contract does not validate the table, so
  this drift is mechanical and silent.
- **OBSERVED, self-resolved**: registry.ts carried 5 tsc errors
  (svelteImporter/vueImporter name mismatch + 3 unused imports) at
  15:31 and was clean by 15:33 — the projections wiring writer fixed
  in-lane mid-sweep. Live-writer churn, not a standing defect.

## NOT PROVEN (unchanged)

Cargo/wasm32 legs (army's live builds), the wiring lanes (shell.ts /
registry / solver / motion — army's in flight), cumulative verify.sh on
a settled tree, the two stale text expectations (army's lanes), browser
feel + visual verdicts — the user's acts.

## Session accounting

Zero product bytes written (correct yield — every lane I scoped was
claimed under my hand, T38 §1.3). Static contract sweep + refusal-vocab
audit + seam checks above. Not committed — the commit is the user's act.
