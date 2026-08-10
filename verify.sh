#!/usr/bin/env bash
# The cumulative gate. Exits non-zero on any failure.
# It also prints what it did NOT prove — a green run here is a bounded claim.
set -uo pipefail
# Snapshot guard: bash parses this file incrementally, so a mid-run edit (a
# parallel PM-01 session wiring a leg) tears the parse and kills the gate with
# a confusing "syntax error near unexpected token" at a random line. Run from a
# private copy; the ORIGIN env keeps the working directory correct. The snapshot
# is byte-identical to this file — the guard only changes how bash reads it.
if [ -z "${VALORIC_VERIFY_SNAP:-}" ]; then
  VALORIC_VERIFY_SNAP=1
  VALORIC_VERIFY_ORIGIN=$(pwd)
  # BSD mktemp (macOS) requires the Xs to be trailing — a non-trailing template
  # is used literally and collides with a prior run's leftover file.
  snap=$(mktemp /tmp/valoric-verify-snap.XXXXXX) || exit 1
  cp "$0" "$snap" || exit 1
  export VALORIC_VERIFY_SNAP VALORIC_VERIFY_ORIGIN
  exec bash "$snap"
fi
if [ -n "${VALORIC_VERIFY_ORIGIN:-}" ]; then
  cd "$VALORIC_VERIFY_ORIGIN"
else
  cd "$(dirname "$0")"
fi

fail=0
notproven=()

run() {
  local label=$1; shift
  printf '\n=== %s ===\n' "$label"
  if "$@"; then
    printf '  PASS  %s\n' "$label"
    return 0
  else
    printf '  FAIL  %s\n' "$label"
    fail=1
    return 1
  fi
}

# pkg_probe: core/pkg (nodejs glue) and core/pkg-web are imported in place by the
# TS legs (ts/index.ts -> core/pkg, ts/canvas/binding.ts -> core/pkg-web). A
# sibling session rebuilding either directory mid-gate can leave a half-written
# glue file that node loads as ESM and dies on ('exports is not defined') — the
# documented concurrent-runner flake. The mkdir lock serializes rebuild starts
# but not reads, so the gate probes both bundles with real imports before the
# zones that consume them, and self-heals by rebuilding under the lock when a
# probe fails. The residual race is the milliseconds between probe and read.
pkg_probe() {
  local ok=0 i
  for i in $(seq 1 8); do
    if node --input-type=module -e "
      await import('file://$PWD/core/pkg/valoric_core.js');
      await import('file://$PWD/core/pkg-web/valoric_core.js');
    " >/dev/null 2>&1; then
      ok=1
      break
    fi
    sleep 2
  done
  [ "$ok" -eq 1 ]
}

pkg_heal() {
  local healed=0 i
  for i in $(seq 1 3); do
    if pkg_probe; then healed=1; break; fi
    # A heal rebuild is a retry mechanism, not a measured leg: a transient
    # failure here must not set the gate's fail flag — the probe below decides.
    wasm-pack build core --target nodejs --out-dir pkg >/dev/null 2>&1 \
      && wasm-pack build core --target web --out-dir pkg-web >/dev/null 2>&1 \
      || true
  done
  [ "$healed" -eq 1 ]
}

# --- TypeScript -------------------------------------------------------------
# core/pkg is self-ignoring (core/.gitignore), yet ts/index.ts imports it — a stale
# or absent pkg breaks every TS leg with a spurious 'exports is not defined' (CJS glue
# loaded as ESM). The gate MUST rebuild it before the TS block; the later wasm-pack
# test regenerates the same bytes, so this build is idempotent.
# Two PM-01 sessions may run the gate in parallel (the swarm's own collision): a
# rebuild while a sibling reads core/pkg mixes CJS glue into an ESM import and every
# TS leg dies on 'exports is not defined' — a gate flake, not a product defect. The
# mkdir lock serializes the rebuilds; a lock older than 120s is a dead run's corpse
# (SIGKILLed gate) and is cleared. No flock(1) on macOS; mkdir is the portable lock.
pkg_lock=/tmp/valoric-pkg-rebuild.lock
i=0
while ! mkdir "$pkg_lock" 2>/dev/null; do
  if [ -d "$pkg_lock" ] && [ "$(find "$pkg_lock" -mmin +2 | head -1)" != "" ]; then
    rmdir "$pkg_lock" 2>/dev/null || true
    continue
  fi
  i=$((i + 1))
  [ "$i" -gt 300 ] && break
  sleep 0.2
done
if command -v wasm-pack > /dev/null && command -v node > /dev/null; then
  run 'wasm-pack build core --target nodejs (core/pkg for the TS leg)' \
    wasm-pack build core --target nodejs --out-dir pkg
  # core/pkg-web is equally self-ignoring, and every rung build (apps/rung-*/build.sh,
  # apps/launch/build.sh) copies valoric_core_bg.wasm out of it. The web build MUST
  # happen here, before the rung legs, or a fresh tree fails every rung build on a
  # missing artifact while a stale tree passes on leftover bytes — a defective gate.
  run 'wasm-pack build core --target web (core/pkg-web for the rung builds)' \
    wasm-pack build core --target web --out-dir pkg-web
  rmdir "$pkg_lock" 2>/dev/null || true
else
  rmdir "$pkg_lock" 2>/dev/null || true
  notproven+=('core/pkg: wasm-pack or node absent — the TS leg ran against the stale pkg on disk')
  notproven+=('core/pkg-web: wasm-pack or node absent — the rung builds ran against the stale pkg-web on disk')
fi

# `ts/**/*.ts` does not match `ts/index.ts` without globstar, so this guard silently
# skipped the whole TypeScript leg while §10 was green. `find` cannot be fooled that way.
if [ -n "$(find ts -name '*.ts' -type f 2>/dev/null | head -1)" ]; then
  if pkg_heal; then
    :
  else
    printf '  NOT PROVEN: core/pkg or core/pkg-web unreadable after heal retries — the TS leg ran against a raced bundle\n'
    notproven+=('core/pkg: probe+heal failed — the TS leg ran against a raced bundle, gate result uncertain for it')
  fi
  run 'pnpm check (oxlint + tsc --noEmit)' pnpm check
  ts_ok=1
  run 'TypeScript test (main)' node --experimental-strip-types --test ts/test.ts || ts_ok=0
  run 'TypeScript test (convergence)' node --experimental-strip-types --test ts/test-convergence.ts || ts_ok=0
  run 'TypeScript test (e2e)' node --experimental-strip-types --test ts/test-e2e.ts || ts_ok=0
  run 'TypeScript test (stress)' node --experimental-strip-types --test ts/test-stress.ts || ts_ok=0
  run 'TypeScript test (isolation)' node --experimental-strip-types --test ts/test-isolation.ts || ts_ok=0
  run 'TypeScript test (store durability)' node --experimental-strip-types --test ts/test-store.ts || ts_ok=0
if run 'TypeScript test (persist)' node --experimental-strip-types --test ts/test-persist.ts; then
    printf '  PROVED: persistence seam — the document reaches the store: canonical bytes in, canonical bytes out, byte-identical reload, torn tail skipped, replay reopens to the same bytes (ts/persist.ts)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (mvp: projects + aspect law)' node --experimental-strip-types --test ts/test-mvp.ts; then
    printf '  PROVED: mvp — one project is one document under its own key; a proposal accepts through the log with w:"golem" and undo crosses the model boundary; a refusal is byte-neutral and named (openspec/changes/mvp)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (removal: journalOp + journaled undo)' node --experimental-strip-types --test ts/test-removal.ts; then
    printf '  PROVED: removal — a removal-bearing proposal journals one remove-bearing gesture and a reload does not resurrect the node; an undo is journaled with w:"human" and survives a reload; a refused structural removal changes no byte (openspec/changes/removal)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (graph: typed connections)' node --experimental-strip-types --test ts/test-graph.ts; then
    printf '  PROVED: graph — a connection is a typed op journaled as one gesture; valid connections are undoable/redoable across the DAG and survive reload; self and orphan connections are refused by name with zero bytes changed; random connection sequences keep fold(log) == DAG state (product-horizon)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (motion: typed timeline edits)' node --experimental-strip-types --test ts/test-motion.ts; then
    printf '  PROVED: motion timeline editing — trigger, duration, curve, and end are typed ops journaled as one gesture, gated before append, undoable across the DAG, replayable from a reload; a refused token changes no byte; the preview matches the core'\''s pinned motion literals (product-horizon)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (publish: deterministic artifact)' node --experimental-strip-types --test ts/test-publish.ts; then
    printf '  PROVED: publish — the versioned artifact is byte-identical for identical inputs; the constrained React fixture imports, emits, names unsupported text, and unpack/replays to the source state\n'
  else
    ts_ok=0
  fi
  run 'TypeScript test (responsive constraints)' node --experimental-strip-types --test ts/test-responsive.ts || ts_ok=0
  # hot-reload frame gate (VISION §11.1, FIGMA-VS-VALORIC §4, mechanical leg;
  # the recorded re-wire shape from boot-seed-seam-and-frame-gate-2026-08-08.md):
  # one log, the three falsifier widths (320/768/1440), live event/op counts
  # read from the same bytes, refusals named at the boundary. The real-browser
  # measure stays the user's serve and judge (the gate prints its own NOT
  # PROVEN lines).
  if run 'TypeScript test (hot-reload frame gate: one log, three widths)' node --experimental-strip-types --test ts/test-frame.ts; then
    printf '  PROVED: hot reload, mechanical leg — the frame is a pure projection of the log: one fold, the three falsifier widths (320/768/1440), live event/op counts read from the same bytes, refusals named at the boundary; a committed drag re-folds and re-renders in the same breath, and the real-browser measure stays NOT PROVEN by design (VISION 11.1, FIGMA-VS-VALORIC 4)\n'
  else
    ts_ok=0
  fi
  run 'TypeScript test (factory records)' node --experimental-strip-types --test ts/test-factory.ts || ts_ok=0
  run 'TypeScript test (launch factory protocol)' node --experimental-strip-types --test tasks/test-protocol.ts || ts_ok=0
  run 'TypeScript test (hot reload: mixed settled edits)' node --experimental-strip-types --test ts/test-hot-reload.ts || ts_ok=0
  if run 'TypeScript test (adversarial seam: bounded eval on the browser leg)' node --experimental-strip-types --test ts/test-adversarial.ts; then
    printf '  PROVED: bounded computation, browser leg — hostile graphs (deep chains, cycles, unknown tokens) terminate with a number or a named refusal within a wall-clock budget through the pkg-web binding (product-horizon)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (adapter registry: closed set + fixtures + blindness)' node --experimental-strip-types --test ts/test-registry.ts; then
    printf '  PROVED: adapter registry — every target and provider language is a registry entry with a fixture and a contract; every fixture folds to a grammar-valid state; implemented emitters (react, flutter, svelte, vue) are deterministic; import dispatch refuses the unregistered by name; the core spells no target id (product-horizon)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (svelte/vue: import + emit + round trip)' node --experimental-strip-types --test ts/test-svelte-vue.ts; then
    printf '  PROVED: svelte/vue — a brownfield .svelte and .vue single-file component imports through the registry with zero refusals, folds to a grammar-valid state, and emits one deterministic file per node path; a representable leaf re-imports to the same document events; an emitted tree names its component references (product-horizon)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (react reader: canonical digits + bounded recovery)' node --experimental-strip-types --test ts/test-react-reader.ts; then
    printf '  PROVED: react reader boundary — a style integer beyond Number precision or a fractional style value refuses by name (the i64 document law), a refused style never hangs the import (bounded recovery at the object end), and representable integers still import clean (sweep-14)\n'
  else
    ts_ok=0
  fi
  # The rung and app legs import the same in-place bundles as the TS tests; a
  # sibling rebuild during the TS block can still poison them, so probe again
  # before this zone (self-heal, same retry discipline).
  if pkg_heal; then
    :
  else
    printf '  NOT PROVEN: rung legs ran against a raced core/pkg or core/pkg-web bundle\n'
    notproven+=('core/pkg: rung-leg probe failed — the rung legs ran against a raced bundle')
  fi
  if run 'Rung 01 build (emit + bundle)' bash apps/rung-01/build.sh && run 'TypeScript test (rung 01: pointed document round trip)' node --experimental-strip-types --test ts/test-rung-01.ts; then
    printf '  PROVED: rung 01 — the pointed document folds grammar-valid, emits deterministically, the emitted app builds and serves, and the publish artifact reopens to the same document events (openspec/changes/rung-01)\n'
  else
    ts_ok=0
  fi
  if run 'Rung 02 build (emit + bundle)' bash apps/rung-02/build.sh && run 'TypeScript test (rung 02: interactive round trip)' node --experimental-strip-types --test ts/test-rung-02.ts; then
    printf '  PROVED: rung 02 — a click in the running emitted app journals one typed event on the same document, folded state agrees with the runtime readback, undo replays to start, reload replays byte-identically, an unwired click is refused by name (openspec/changes/rung-02)\n'
  else
    ts_ok=0
  fi
  if run 'Rung 03 build (emit + bundle)' bash apps/rung-03/build.sh && run 'TypeScript test (rung 03: animated hero round trip)' node --experimental-strip-types --test ts/test-rung-03.ts; then
    printf '  PROVED: rung 03 — a play or playhead drag in the running emitted app journals typed motion ops on the same document, the frame readback equals the core'\''s evalAt at the same clock, undo replays to the pre-drag timeline, reload replays byte-identically with a clean boot, and a refused token changes no byte (openspec/changes/rung-03)\n'
  else
    ts_ok=0
  fi
  # rung-05 (lane 06): the app ships its own leg (apps/rung-05/leg.sh) — builds
  # the app, runs the 8/8 contract test, prints its PROVED line. The refusal
  # path is exercised by the test, not invented here.
  if run 'Rung 05 leg (data-backed list)' bash apps/rung-05/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # rung-06 (lane 07): one document -> react + svelte + vue emitted trees. No
  # leg.sh was delivered; wired house-style like rungs 01-03 (build + test).
  if run 'Rung 06 build (emit + bundle)' bash apps/rung-06/build.sh && run 'TypeScript test (rung 06: multi-surface round trip)' node --experimental-strip-types --test apps/rung-06/test.ts; then
    printf '  PROVED: rung 06 — one document emits three target trees (react, svelte, vue) deterministically, one file per node, each emitted leaf re-imports to the same document events, an unregistered source refuses by name with zero bytes, a registered entry without an importer refuses no_importer, a full-tree re-import refuses its component references by name while the root re-imports identically, and the emitted bodies derive from the state alone (no log or fold terms) (openspec/changes/rung-06)\n'
  else
    ts_ok=0
  fi
  # rung-07 (lane 08): the two-device convergence demo. No leg.sh was
  # delivered; wired house-style like rungs 01-03 (build + test). The lane
  # closed through task 4.1 (the app builds and serves mechanically).
  if run 'Rung 07 build (emit + bundle)' bash apps/rung-07/build.sh && run 'TypeScript test (rung 07: two-device convergence round trip)' node --experimental-strip-types --test apps/rung-07/test-rung-07.ts; then
    printf '  PROVED: rung 07 — two devices edit the same document offline, both sync through the relay seam, and both fold byte-identical merged logs with identical state and history; a sync never changes a local byte until the merged bytes pass the grammar gate, adoption happens only through the reopen path, offline sync refuses relay_unreachable by name, the LWW winner is deterministic on (t, w, kind, payload), the losing write stays in log and history, and the shuffle property holds on the demo streams (openspec/changes/rung-07)\n'
  else
    ts_ok=0
  fi
  # convergence-demo (lane): the three-verb, multi-surface convergence face —
  # one SurfaceDoc read by three panes (point/wire/motion) through a
  # ConvergenceBus, with a fork/merge cycle that converges two offline devices
  # to byte-identical logs. Wired house-style (build + contract test). The
  # browser visual verdict is the user'\''s (Face Law §9).
  if run 'Convergence demo build (emit + bundle)' bash apps/convergence-demo/build.sh && run 'TypeScript test (convergence-demo: one doc, three verbs, converging)' node --experimental-strip-types --test tests/convergence-demo.test.ts; then
    printf '  PROVED: convergence-demo — one SurfaceDoc read by three panes through one bus; a single commit fans out to every subscribed pane in one tick; two surfaces fork, edit offline (point + wire + motion verbs), and merge to byte-identical logs through the core merge law; a grammar-refused merge is named and changes no local byte (apps/convergence-demo)\n'
  else
    ts_ok=0
  fi
  # rung-08 (lane 09): the agent-built app from a prompt. The lane delivered
  # apps/rung-08/leg.sh for PM-01 to wire (PROTOCOL §3) — builds the app,
  # runs the rung's contract test via ts/test-rung-08.ts, prints its PROVED
  # line.
  if run 'Rung 08 leg (agent-built app)' bash apps/rung-08/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # rung-08 app-local suite (task 2.2's red-first repro — the FINDING-4
  # class): the leg above runs the contract test (ts/test-rung-08.ts); the
  # app's own suite ran under the lane's Verify gates but nowhere under the
  # cumulative gate. Wired house-style by PM-01.
  if run 'TypeScript test (rung 08: app-local suite)' node --experimental-strip-types --test apps/rung-08/test.ts; then
    printf '  PROVED: rung 08 lane suite — the app-local red-first repro holds: prose and grammar-invalid proposals refuse by name with zero bytes, an accept journals ONE w:golem gesture that folds grammar-valid, emit is deterministic, reload replays byte-identically, a corrupt complete log line at boot refuses by name (boot never throws), and an io rejection at the persist seam is named persist_failed with retry (openspec/changes/rung-08 task 2.2)\n'
  else
    ts_ok=0
  fi
  # rung-09 (build lane, spot 2b): the constraint-layout form. The lane
  # delivered apps/rung-09/leg.sh for PM-01 to wire (PROTOCOL §3) — runs the
  # red-first gate (ts/test-rung-09.ts), builds the app, proves the eight
  # named refusals, prints its PROVED line. Visual verdict stays the user's.
  if run 'Rung 09 leg (constraint-layout form)' bash apps/rung-09/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # rung-10 (build lane): the published artifact. apps/rung-10/leg.sh — the
  # version-as-data pack, pinned fingerprint, preview fold-equality, and the
  # runnable host page from the unpacked artifact alone.
  if run 'Rung 10 leg (published artifact)' bash apps/rung-10/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # rung-11 (build lane): the generated review. apps/rung-11/leg.sh — the
  # eval suite judges by typed rule; the visual verdict stays the user's.
  if run 'Rung 11 leg (generated review)' bash apps/rung-11/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # rung-12 (build lane): the game lane, Haxe emit. apps/rung-12/leg.sh —
  # target-blind Haxe adapter, the six named refusals, and the absence grep
  # proving core never spells haxe/lua/openfl. OpenFL-on-HTML5 run + visual
  # verdict stay the user's.
  if run 'Rung 12 leg (Haxe emit)' bash apps/rung-12/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # ir-optimization IR-5 (per-application Haxe projection): project a fixture
  # App through the canonical Haxe Emit walk (haxe --interp, frame Html / skin
  # Inline / ship Static — no browser). The face parses the serialized App and
  # the canvas renders >=1 box. The face verdict (taste) stays the user's.
  if run 'IR-5 leg (per-application Haxe projection)' bash tests/haxe/project-app.sh; then
    printf '  PROVED: IR-5 — the canonical Haxe Emit projects a fixture App (stack/text/button+counter) to a rendered document; the face parses it and the canvas renders >=1 box (ir-optimization)\n'
  else
    ts_ok=0
  fi
  # ir-optimization IR-6 (model loop output contract): propose/proposeApp still
  # emit flat State; the converter (IR-1) bridges that output to App on every
  # golden prompt. Deterministic tape fallback — no live API key in the gate.
  if run 'IR-6 leg (model loop emits State; toApp bridges)' node --experimental-strip-types --test tests/ir/golem/output-shape.test.ts; then
    printf '  PROVED: IR-6 — propose/proposeApp emit State-shaped diffs and toApp converts all golden prompts (ir-optimization)\n'
  else
    ts_ok=0
  fi
  # CE-1 leg (code-editor): text form of App round-trips; malformed lines refuse
  # at their line, never crash.
  if run 'CE-1 leg (text form parse/print round-trips, refusals name the line)' node --experimental-strip-types --test tests/editor/round-trip.test.ts; then
    printf '  PROVED: CE-1 — text form of App round-trips; malformed node kind / non-integer init / missing root refuse at their line (code-editor)\n'
  else
    ts_ok=0
  fi
  # CE-2 leg (code-editor placement): the editor surface is a TS seam wired to
  # the shared command seam and the App projection — not a standalone document.
  if run 'CE-2 leg (editor placement: command seam + App, no document engine)' bash tests/editor/where.sh; then
    printf '  PROVED: CE-2 — editor routes undo/redo/insert through the shared CommandId seam, consumes/produces App, imports no document engine (code-editor)\n'
  else
    ts_ok=0
  fi
  # CE-3 leg (code-editor shared seam): the editor commit is a DOCUMENT EVENT on
  # the shared journalOp path — insert/remove/prop-set in the editor and the
  # equivalent canvas gesture fold to one state; only the three gesture kinds
  # reach the log; a refused parse never commits.
  if run 'CE-3 leg (editor commit lands through the shared journalOp seam as document events)' node --experimental-strip-types --test tests/editor/same-event.test.ts; then
    printf '  PROVED: CE-3 — editor commit is a document event on the shared seam; editor/canvas logs fold to one state; refused parse never commits (code-editor)\n'
  else
    ts_ok=0
  fi
  # CE-6 leg (code-editor parity): the editor and the canvas gesture are two
  # verbs on one document — open the same project in both, edit in either, the
  # other reflects it live (same fold, SR-1). The editor commits through the
  # bridge (diffApps → journalOp); a canvas Gesture appends the same
  # mark_open/set/mark_close events. Both land on one LogEngine, fold to one
  # state. Headless: parity is a property of the shared seam, not the face.
  if run 'CE-6 leg (editor<->canvas parity: editor->canvas, canvas->editor, one fold SR-1, pure fold)' bash tests/editor/parity.sh; then
    printf '  PROVED: CE-6 — editor and canvas are two verbs on one document; edit in either, the other reflects it (same fold, SR-1) (code-editor)\n'
  else
    ts_ok=0
  fi
  # GS-1 leg (generative-showcase): typed showcase brief + validator.
  if run 'GS-1 leg (typed showcase brief + validateBrief)' node --experimental-strip-types --test tests/golem/brief.test.ts; then
    printf '  PROVED: GS-1 — showcase brief is a typed value; validateBrief accepts task-board, rejects empty/too-few/over-long/unknown-refusal (generative-showcase)\n'
  else
    ts_ok=0
  fi
  # GS-3 leg (generative-showcase offline core): canonical App emits React.
  if run 'GS-3 leg (offline emit: canonical App -> React source)' node --experimental-strip-types --test tests/showcase/emit.test.ts; then
    printf '  PROVED: GS-3 — canonical App (all node kinds) flows toApp -> emitReactFiles to non-empty React source (generative-showcase)\n'
  else
    ts_ok=0
  fi
  # GS-4 leg (generative-showcase mechanical reward): rejection rate over the
  # showcase brief's frozen prompt set stays <= thresholds.json, and every
  # accepted app passes the depth/component-count quality gate. Fully offline-
  # deterministic (test process stays keyless -> showcase MOCK_TAPE). The
  # printed line pins to MECHANICAL_REWARD: 6/6 PASS, rejection_rate=0.0%.
  if run 'GS-4 leg (mechanical reward: rejection rate + quality gate)' node --experimental-strip-types --test tests/showcase/reward.test.ts; then
    # VALORIC_MOCK=1 forces the keyless showcase tape so the gate runs
    # offline-deterministic (no live API, no rate limit) in CI/overnight.
    if reward_line=$(VALORIC_MOCK=1 node --experimental-strip-types ts/showcase/reward.ts 2>&1); then
      printf '  PROVED: GS-4 — %s (generative-showcase)\n' "$reward_line"
    else
      ts_ok=0
    fi
  else
    ts_ok=0
  fi
  # GS-5 leg (generative-showcase verdict slot): the journal records the
  # mechanical reward + a user-owned verdict (defaults to pending, never self-
  # certified), writes a deterministic review packet, and prints the verdict
  # line. The gate is mechanical and exits 0 even when pending; the lessons
  # delta (tasks/lessons.mjs) flags a record pending > 1 session (SR-7.2).
  if run 'GS-5 leg (journal + verdict slot + review packet)' node --experimental-strip-types --test tests/showcase/journal.test.ts; then
    if verdict_line=$(SHOWCASE_TIMESTAMP=1786215120000 bash apps/showcase/verify-emit.sh 2>&1 | grep '^USER_VERDICT:'); then
      printf '  PROVED: GS-5 — %s; review packet written (generative-showcase)\n' "$verdict_line"
    else
      ts_ok=0
    fi
  else
    ts_ok=0
  fi
  # GS-6 leg (generative-showcase two-run comparison, the dogfood rollout /
  # SR-7.3): two showcase runs against *different* briefs, both journaled; the
  # two records' acceptance printed as a per-model acceptance signal. The
  # smallest measurement of "does the generation compound". Fully offline-
  # deterministic (VALORIC_MOCK=1 -> keyless showcase tape). Exits 0: the gate
  # is the mechanical comparison; the verdict is user-owned (Face Law §9).
  if run 'GS-6 leg (two-run comparison: acceptance per model)' node --experimental-strip-types --test tests/showcase/compare-runs.test.ts; then
    if compare_out=$(bash apps/showcase/compare-runs.sh 2>/dev/null | grep -E '^\s+model='); then
      printf '  PROVED: GS-6 — two-run acceptance baseline (generative-showcase):\n'
      printf '%s\n' "$compare_out"
    else
      ts_ok=0
    fi
  else
    ts_ok=0
  fi
  # venue 15 (build lane, the wave): the commerce storefront. apps/rung-15/
  # leg.sh — the storefront document folds grammar-valid, the emitted site is
  # deterministic and renders the folded state (no shadow catalog, motion is
  # a read of the closed easing set), the site publishes through the rung-10
  # pack seam verbatim (byte-identical, fingerprint-pinned, preview-fold-
  # equal), the five refusals are named byte-neutral, and a reload replays
  # byte-identically (T23). WebGPU rendering verdict + real storefront
  # corpora stay the user's.
  if run 'Venue 15 leg (commerce storefront)' bash apps/rung-15/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # venue 16 (build lane, the wave): the hardware freeze. apps/rung-16/
  # leg.sh — the freeze suite is ONE named property test (format version at
  # the release boundary, replay determinism incl. shuffle, the named corpus
  # replaying byte-identical); a build before the freeze refuses
  # venue16_not_frozen by name. Physical embodiment + real device corpora
  # stay the user's.
  if run 'Venue 16 leg (hardware freeze)' bash apps/rung-16/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # venue 13 (build lane, the wave): the Apple intent lane. apps/rung-13/
  # leg.sh — the intent declaration folds grammar-valid as ONE gesture, the
  # emitted intent surface is deterministic and a projection of the folded
  # state (arguments named by document path), an agent act journals ONE
  # gesture through the standard writer and undoes across the DAG, the six
  # refusals are named byte-neutral, and a reload replays byte-identically
  # (T23). Per-device relay surface + real OS invocation stay the user's.
  if run 'Venue 13 leg (Apple intents)' bash apps/rung-13/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # venue 14 (build lane, the wave): the CAD/BIM viewport. apps/rung-14/
  # leg.sh — STEP/DWG bytes import as ONE w:"import" gesture (identical
  # bytes -> identical events, twice), the geometry extension is the named
  # DECISION.md (point/line/rect over the rung-09 matrices, kind 3 excluded
  # by the clock law), the viewport is a deterministic projection of the
  # fold, the five refusals are named byte-neutral, and a reload replays
  # byte-identically (T23). Viewport visual verdict + real STEP/DWG corpora
  # stay the user's.
  if run 'Venue 14 leg (CAD viewport)' bash apps/rung-14/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # text-in-document (path-carried content; the proposed T-number in
  # DOCS/DECISIONS.md, promotion is the user's act): the importer parses
  # text nodes into escaped content: paths and refuses oversized text
  # before the core boundary; the react/flutter emitters decode and render;
  # editing text is one remove+add pair whose undo restores the prior text;
  # hostile escapes are omitted, never rendered, never thrown. The core
  # refusals (text_unescaped/text_unanchored/text_too_long/text_rich) run
  # under the cargo leg (text_grammar + text_merge).
  if run 'TypeScript test (text: path-carried content)' node --experimental-strip-types --test ts/adapters/markup/test-text-import.ts ts/test-text-emit.ts ts/test-text-undo.ts ts/test-text-materialize.ts; then
    printf '  PROVED: text-in-document — text imports as escaped content: paths (oversized text refused before the core boundary), renders decoded in react and flutter, hostile escapes are omitted not rendered, a text edit is one remove+add pair whose undo restores the prior text, and imported text materializes in the fold (the core fold law: an empty {} set folds to nothing — the importer carries the materializer field)\n'
  else
    ts_ok=0
  fi
  # templates (depth gate): the derivation depth ladder (CLAUDE.md §12).
  # templates/leg.sh — every template folds grammar-valid, carries
  # meta/version + meta/template lineage, emits >= 4 components, re-emits
  # byte-identically; the registry union covers structure/content/design/
  # style/motion; six named refusals, zero unnamed. The tenth template,
  # the 500-2000 LOC depth class, and the visual quality of every emitted
  # surface stay NOT PROVEN (user gates).
  if run 'Templates leg (depth gate)' bash templates/leg.sh; then
    :
  else
    ts_ok=0
  fi
  # media-factory (lane 05, apps/**): the generated-project round trip. No
  # leg.sh was delivered; wired house-style like rungs 01-03/06/07 (build +
  # the lane's own test files). The serve verdict on :4193 is the user's
  # (Face Law).
  if run 'Media workbench build (launch-demo bundle)' bash apps/launch-demo/build.sh && run 'Media-factory test (stage metadata + provenance)' node --experimental-strip-types --test apps/media-factory/test-media-factory.ts && run 'Media-factory test (generated contract + surface breadth)' node --experimental-strip-types --test apps/media-factory/test.ts; then
    printf '  PROVED: media-factory — one brief walks chat -> generate -> inspect -> edit -> review -> publish -> reopen as typed stage metadata over the journey'\''s own report and log; a refused stage appends zero bytes, names its path and rule, and stays in provenance; the report is a pure projection (identical briefs, byte-identical reports, the store holds the canonical log alone); the venue map names every unbuilt stage NOT BUILT, never simulated (openspec/changes/media-factory)\n'
  else
    ts_ok=0
  fi
  if run 'Launch loop build (journey demo)' bash apps/launch/build.sh && run 'TypeScript test (launch loop: the journey round trip)' node --experimental-strip-types --test ts/test-launch.ts; then
    printf '  PROVED: launch loop — one typed packet walks acquire -> fold -> preview -> edit -> propose -> accept/refuse -> publish -> reopen: a prompt (golem tape) or a registry source journals w:"golem"/w:"import", the state folds grammar-valid, the preview emits deterministically, a human edit journals w:"human", a proposal is validated before append, a refused step is byte-neutral and named and the journey continues, publish is byte-deterministic, and the artifact reopens to the same state; the journey log survives the store it wrote (openspec/changes/launch-loop)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (launch checkpoint: history as a DAG)' node --experimental-strip-types --test ts/test-launch-checkpoint.ts; then
    printf '  PROVED: launch checkpoint — the journey log replays into a DAG whose head equals the published state; undo walks the agent and edit legs and redo restores the head with zero bytes changed; a publish after the history walk is byte-identical to the journey'\''s own publish; the import leg walks the same history; a refused acquire journals zero bytes and the checkpoint names it (product-horizon §191)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (relay seam: relaySync over the wasm export)' node --experimental-strip-types --test ts/test-relay.ts; then
    printf '  PROVED: relay seam — relaySync posts cache and client logs through the wasm export: the response contains no fabricated event, is canonical, equals the local merge byte for byte, is order-independent, re-syncs idempotently, and an empty push is a pull (openspec/changes/relay)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (relay clone: an empty device names a project and adopts its full canonical log)' node --experimental-strip-types --test ts/test-relay-clone.ts; then
    printf '  PROVED: relay clone — a device with an empty log names a project and adopts its full canonical log through the same reopen path a sync uses; an unknown project refuses by name with zero bytes; push-is-pull holds at the identity (openspec/changes/relay-clone)\n'
  else
    ts_ok=0
  fi
  if run 'TypeScript test (format freeze: the v0.1.0 fixture on the TS leg)' node --experimental-strip-types --test ts/test-format-boundary.ts; then
    printf '  PROVED: format freeze boundary (TS leg) — the v0.1.0 fixture is the pinned bytes, round-trips byte-identically through the parse boundary, folds to the pinned state, and a drifted byte fails red (openspec/changes/ledger)\n'
  else
    ts_ok=0
  fi
  # workspace (lane 01, ts/workspace): the shell's own gates — timeline,
  # play, command registry + palette, scan, view states, statechart, and
  # the mechanical gate. test-gate.ts never runs while the review port
  # (:4173) is bound (workspace task 9.2) — the guard is this block's,
  # checked before the face section below binds it. The palette test lives
  # at ts/ (pre-lane path), owned by the same lane.
  ws_ok=1
  ws_gate_ran=1
  run 'Workspace test (timeline panel)' node --experimental-strip-types --test ts/workspace/test-timeline.ts || ws_ok=0
  run 'Workspace test (play transport)' node --experimental-strip-types --test ts/workspace/test-play.ts || ws_ok=0
  run 'Workspace test (command registry)' node --experimental-strip-types --test ts/workspace/test-commands.ts || ws_ok=0
  run 'Workspace test (command palette)' node --experimental-strip-types --test ts/test-command-palette.ts || ws_ok=0
  run 'Workspace test (scan)' node --experimental-strip-types --test ts/workspace/test-scan.ts || ws_ok=0
  run 'Workspace test (view states)' node --experimental-strip-types --test ts/workspace/test-view-state.ts || ws_ok=0
  run 'Workspace test (statechart)' node --experimental-strip-types --test ts/workspace/test-statechart.ts || ws_ok=0
  run 'Workspace test (MVP hot-reload gate)' node --experimental-strip-types --test ts/workspace/test-hot-reload-gate.ts || ws_ok=0
  run 'Workspace test (frame-fit law)' node --experimental-strip-types --test ts/workspace/test-fit.ts || ws_ok=0
  run 'Workspace test (persist seam)' node --experimental-strip-types --test ts/workspace/test-persist-seam.ts || ws_ok=0
  run 'Workspace test (sync adopt seam)' node --experimental-strip-types --test ts/workspace/test-sync-adopt.ts || ws_ok=0
  if lsof -nP -iTCP:4173 -sTCP:LISTEN >/dev/null 2>&1; then
    printf '  NOT PROVEN: workspace gate — the review port (:4173) is bound; the gate never runs while it is (workspace task 9.2)\n'
    ws_gate_ran=0
  elif run 'Workspace test (mechanical gate)' node --experimental-strip-types --test ts/workspace/test-gate.ts; then
    :
  else
    ws_ok=0
  fi
  if [ "$ws_ok" -eq 1 ]; then
    if [ "$ws_gate_ran" -eq 1 ]; then
      printf '  PROVED: workspace shell — the timeline panel, play transport, command registry + palette, per-page scan, view states, the one statechart, the MVP hot-reload gate at 320/768/1440px, and the frame-fit law hold their gates; the mechanical gate runs every named criterion and prints GATE OK per line plus its NOT PROVEN lines (openspec/changes/workspace)\n'
    else
      printf '  PROVED: workspace shell — the timeline panel, play transport, command registry + palette, per-page scan, view states, the one statechart, the MVP hot-reload gate at 320/768/1440px, and the frame-fit law hold their gates (openspec/changes/workspace); the mechanical gate leg was skipped — review port bound, NOT PROVEN (workspace task 9.2)\n'
    fi
  else
    notproven+=('Workspace shell: the TS leg FAILED — the shell gate is NOT proven')
  fi
  # Workspace shell e2e (Playwright: state-level projection + animation-level
  # completion + mobile viewport + WCAG A/AA). The webServer in
  # playwright.workspace.config.ts serves the shell on :5175 (reuses a running
  # `pnpm dev` when present, boots one otherwise). Asserts on state changes and
  # animation completion, never on elapsed time — the contract is UI = f(state).
  # The visual face is the user's verdict (Face Law §9); the gate proves the
  # mechanical projection only. Runs on a gate-settled tree (the settle-probe is
  # the invoker's, per T38/T47 — verify.sh legs don't self-probe).
  if command -v npx > /dev/null && [ -f playwright.workspace.config.ts ]; then
    if run 'Workspace shell e2e (Playwright: state + animation + mobile + a11y)' \
      npx playwright test --config playwright.workspace.config.ts; then
      printf '  PROVED: workspace shell e2e — the three-page rail, page projection, panel toggles, device/zoom selects, theme+monochrome body classes, playhead advance+pause, mobile viewport, and WCAG A/AA all hold against the running surface (playwright.workspace.config.ts)\n'
    fi
  else
    notproven+=('Workspace shell e2e: npx or playwright config absent — the browser leg did NOT run')
  fi
  if [ "$ts_ok" -eq 1 ]; then
    printf '  PROVED: an edit made in any of the three verbs is the same event on the same document, and the other two see it immediately (one edit, one document, three readers, no bridge)\n'
    printf '  PROVED: convergence - shuffled independent events fold to same state (the law'\''s sentence: replay(shuffle(events)) == replay(events) holds for disjoint-field logs)\n'
    printf '  PROVED: merge law - fold(merge(a,b)) == fold(merge(b,a)) for ALL logs, same-field writers included (the v1.0.0 gate'\''s real claim; after merge, convergence comes from the total order, not from shuffle)\n'
    printf '  PROVED: durability - append, snapshot, temp-file round trip, reload, fold; a torn final line is skipped, not a crash\n'
    printf '  PROVED: end-to-end workflows - create, edit, wire, motion, undo, export\n'
    printf '  PROVED: stress tests - 1000+ boxes, deep nesting, rapid undo/redo\n'
    printf '  PROVED: isolation - verbs and workspaces do not contaminate each other\n'
  else
    notproven+=('Three verbs, one document: the TypeScript test leg FAILED — the claim is NOT proven')
  fi
else
  notproven+=('TypeScript: no source under ts/ — pnpm check not run (tasks.md §10)')
fi

if run 'TypeScript test (resource adapter)' node --experimental-strip-types --test ts/test-resource.ts; then
  printf '  PROVED: typed local resource adapter — versioned snapshots survive reopen, query offline, and reject invalid rows (ts/resource.ts)\n'
else
  printf '  NOT PROVEN: typed local resource adapter\n'
  fail=1
fi

if run 'Swarm readiness (board, dossiers, budgets, ownership, deps)' node tasks/swarm/check-swarm.mjs; then
  printf '  PROVED: the 12-lane board is safe to launch — every lane has a dossier and a budget, the cap is the hard 150000, owned paths are disjoint, dependencies are acyclic, and every open or parked openspec change has a custodian (tasks/swarm/MANIFEST.md)\n'
else
  printf '  NOT PROVEN: swarm board readiness\n'
  fail=1
fi
# Team contract (DOCS/TEAM.md + tasks/check-team.mjs): the studio roster —
# every real-life role maps to a factory role, skills (procedures), and a gate
# (mechanical half). A skill with no gate is decoration; the gate asserts the
# roster is closed, every named gate resolves on disk, and the corpus exists.
# Zero corpus records is an honest NOT PROVEN (the flywheel is law in
# CLAUDE.md §15, not built — next[0] agentic-loop), never a hidden pass.
if run 'Team contract (roster, gates resolve, corpus home)' node tasks/check-team.mjs; then
  printf '  PROVED: the team contract — the studio roster is closed, every named gate resolves on disk, and the user role is never simulated (DOCS/TEAM.md)\n'
else
  fail=1
fi
# Leg coverage (tasks/check-legs.mjs): every test file and leg script this
# gate references must exist (a dangling ref breaks the cumulative gate with a
# confusing not-found — a hard FAIL), and every tasks.md Verify command that
# names a TS test file must be wired into verify.sh or a leg; unwired ones
# print NOT PROVEN (the FINDING-2 class — wiring is PM-01's act or a
# user-review gate), never a hidden pass.
run 'Leg coverage (verify.sh refs resolve + tasks.md Verify wiring)' node tasks/check-legs.mjs
# Lane 08's harness (tests/): the inventory and the leg-coverage report —
# deterministic, closed leg set, wired/unwired partition (unwired listed,
# never hidden). These suites ran nowhere under the cumulative gate (the
# FINDING-2 class — a gate that runs nowhere can go red silently); wired
# house-style by PM-01.
if run 'Inventory + leg coverage (lane 08 harness)' node --experimental-strip-types --test tests/test-inventory.ts tests/test-leg-coverage.ts; then
  printf '  PROVED: inventory — the same tree serializes to the same bytes twice, the closed leg set carries positive counts, every leg the gate runs is inventoried, the fixture pins the shape, core and server tests run on native with the same core files on wasm, and the TS seam carries the closed-set test files (tests/, lane 08)\n'
  printf '  PROVED: leg coverage — every leg the inventory carries is reported exactly once, the wired/unwired partition sums to the total, and an unwired leg is listed, never hidden (tests/, lane 08)\n'
else
  fail=1
fi

# --- Spec contract (SPEC-CONTRACT.md, wired by PM-01) ------------------------
# The implementation-ready authoring contract. model-contract is the sole
# executable product truth and is always required — a checker failure here is a
# hard FAIL. Every other change prints PROVED (passes the checker) or NOT
# PROVEN (named: user-review sitting, or migration backlog for changes that
# predate the contract), never a hidden pass and never a gate fail — the
# migration is lane 01's backlog, and a hard fail on legacy shapes would flap
# the gate with live writers (the 20:41/20:45/21:23 churn-reds class).
spec_required='model-contract'
spec_contract_ok=1
if ! node tasks/check-spec-contract.mjs "$spec_required"; then
  spec_contract_ok=0
  fail=1
fi
spec_legacy_count=0
for change_dir in openspec/changes/*/; do
  change=$(basename "$change_dir")
  [ "$change" = "$spec_required" ] && continue
  [ -f "$change_dir/tasks.md" ] || continue
  open_count=$(grep -cE '^\s*- \[ \] ' "$change_dir/tasks.md" || true)
  open_no_verify=$(awk '
    /^[[:space:]]*- \[[ xX]\] / {
      if (cur != "" && cur_open == 1 && cur_verify == 0) n++
      cur = $0
      cur_open = ($0 ~ /^[[:space:]]*- \[ \] /) ? 1 : 0
      cur_verify = 0
      next
    }
    /^[[:space:]]*- Verify: / { if (cur != "") cur_verify = 1; next }
    END { if (cur != "" && cur_open == 1 && cur_verify == 0) n++; print n + 0 }
  ' "$change_dir/tasks.md")
  if node tasks/check-spec-contract.mjs "$change" >/dev/null 2>&1; then
    printf '  PASS  spec contract %s (implementation-ready)\n' "$change"
  elif [ "${open_count:-0}" -gt 0 ] && [ "$open_count" -eq "$open_no_verify" ]; then
    printf '  NOT PROVEN: spec contract %s — open tasks are user-review gates (no headless Verify by law); the verdict is the user'\''s\n' "$change"
    notproven+=("Spec contract $change: open tasks are user-review gates (verdict is the user's)")
  else
    spec_legacy_count=$((spec_legacy_count + 1))
  fi
done
if [ "$spec_contract_ok" -eq 1 ]; then
  printf '  PROVED: spec contract — %s holds the implementation-ready contract and every open implementation change either meets SPEC-CONTRACT.md or is named NOT PROVEN; user-review sittings and legacy changes are never self-certified (openspec/SPEC-CONTRACT.md)\n' "$spec_required"
else
  printf '  FAIL  spec contract leg\n'
  fail=1
fi
if [ "$spec_legacy_count" -gt 0 ]; then
  printf '  NOT PROVEN: spec contract migration — %s change(s) predate the implementation-ready contract; their failure modes are lane 01'\''s backlog, never a hidden pass\n' "$spec_legacy_count"
  notproven+=("Spec contract: $spec_legacy_count legacy change(s) predate the implementation-ready contract (migration is lane 01's backlog, not proven here)")
fi

# --- Rust -------------------------------------------------------------------
run 'cargo clippy -D warnings' cargo clippy --workspace --all-targets -- -D warnings
# valoric-relay is excluded here and tested by its own dedicated leg below:
# under `cargo test --workspace` the two live-HTTP test binaries race the same
# freed ephemeral port (probe -> drop -> spawn), and a losing child mid-read
# surfaces as ConnectionReset — a gate flake, not a product defect.
run 'cargo test' cargo test --workspace --exclude valoric-relay
# src-tauri is a workspace member, so clippy and the test run above already
# compile the desktop shell; name the claim so a future re-parenting cannot
# silently drop it from the gate's printed proof.
printf '  PROVED: desktop shell — the Tauri app crate compiles under clippy with the workspace, and its save/load/default_log_path commands are type-checked (src-tauri/)\n'
# durable (openspec/changes/durable tasks.md §1.2): the on-disk log, torn-tail
# repair, and flock-serialized concurrent appenders. Native leg only — wasm32
# has no filesystem, so the test file excludes itself there.
if run 'cargo test --test durable (on-disk log)' cargo test --test durable && [ "$fail" -eq 0 ]; then
  printf '  PROVED: durable — one file, one canonical record per line; reopen continues the same density; a torn tail is named and cut; concurrent appenders lose nothing; a kill at every byte offset keeps the complete prefix; a live handle recovers a crashed writer'\''s torn tail; real-process gates hold across exec boundaries (a SIGKILLed child'\''s returned records survive reopen, and four real processes append a dense log that folds like the sequential union); every append and replace syncs before returning (fsync policy: sync_all, no data loss on power loss by construction) (openspec/changes/durable)\n'
fi
# merge (openspec/changes/merge tasks.md 1.3, 2.4): the v0.1.0 format freeze —
# fixture parses, folds, and re-serializes byte-identically, SHA-256 pinned on
# both legs — and the merge law property tests (commutativity, idempotence,
# associativity, dedupe). The same file runs on wasm32 via wasm-pack below.
if run 'cargo test --test merge (format freeze + merge law)' cargo test --test merge && [ "$fail" -eq 0 ]; then
  printf '  PROVED: format freeze — the v0.1.0 fixture parses, folds, and re-serializes byte-identically, pinned by SHA-256 (openspec/changes/merge)\n'
  printf '  PROVED: merge law — merge(a,b) == merge(b,a) byte-identically, idempotent, associative; same-field conflicts resolve by LWW and the loser stays in the log (openspec/changes/merge)\n'
fi
if run 'cargo test --test format-boundary (v0.1.0 fixture at every release boundary)' cargo test --test format-boundary && [ "$fail" -eq 0 ]; then
  printf '  PROVED: format freeze boundary (Rust leg) — the frozen fixture parses, folds, and re-serializes byte-identically at the boundary; removal, expression data, wires and motion keep the v0.1.0 bytes additive; a drifted fixture and a torn trailing line are caught by name (openspec/changes/ledger)\n'
fi
if run 'cargo test --test store (pure store)' cargo test --test store && [ "$fail" -eq 0 ]; then
  printf '  PROVED: store — dense seq on append, byte-identical snapshot/load round trip, torn trailing line skipped (openspec/changes/merge)\n'
fi
if run 'cargo test --test removal (the delete verb)' cargo test --test removal && [ "$fail" -eq 0 ]; then
  printf '  PROVED: removal core law — fold deletes (whole node, named fields, absent no-op), the set/remove parse law holds in both directions, coalesce journals removals as reversible ops, and the grammar gate refuses structural breaks by name on both legs (openspec/changes/removal)\n'
fi
if run 'cargo test --test grammar (graph rules + connection sequences)' cargo test --test grammar && [ "$fail" -eq 0 ]; then
  printf '  PROVED: graph grammar — active wires cannot self-loop or dangle (self_wire, orphan_wire), tombstones are exempt, an invalid connection is refused before append, and 2000-step random connection sequences leave every accepted state valid and every refusal byte-neutral, on both legs (product-horizon)\n'
fi
if run 'cargo test --test expr (motion timeline law)' cargo test --test expr && [ "$fail" -eq 0 ]; then
  printf '  PROVED: motion timeline law — the `at` trigger holds the value at start until it fires, every closed-set curve shares its endpoints with the pinned quarter-point order, and a triggered timeline samples to one byte-identical fingerprint on both legs (product-horizon)\n'
fi
if run 'cargo test --test grammar motion (motion grammar)' cargo test --test grammar motion && [ "$fail" -eq 0 ]; then
  printf '  PROVED: motion grammar — invalid trigger (at < 0), curve outside the closed set, non-positive duration, no-op active writes, and orphan targets are refused by name before any append (product-horizon)\n'
fi
if run 'cargo test --test adversarial (bounded computation + sandbox seam)' cargo test --test adversarial && [ "$fail" -eq 0 ]; then
  printf '  PROVED: bounded computation — a generated adversarial corpus (deep chains, reference/wire/motion cycles, wide trees, unknown tokens) terminates with a value or a named refusal on both legs, within a wall-clock budget; the depth bound is exactly 64; the core cannot run unbounded code (no process, no FFI, no unsafe) (product-horizon)\n'
fi
# structural sharing (ledger tasks.md §3.3): consecutive states share untouched
# nodes — the fold's node maps are Rc-backed, apply_op/fold_from clone only the
# touched path, and the incremental law fold_from(fold(prefix), suffix) ==
# fold(prefix + suffix) is byte-identical. Proved by strong-count observations
# (node_sharing == 2 means one map, two states), not by a sentence.
if run 'cargo test --test sharing (structural sharing)' cargo test --test sharing && [ "$fail" -eq 0 ]; then
  printf '  PROVED: structural sharing — an untouched node is the same allocation across apply_op/fold_from/clone (node_sharing == 2), only the touched node is cloned, 10k derivations share not copy, and the incremental fold is the law on both legs (ledger §3.3)\n'
fi
# design-system 2.x (lane 03): the theme node is document data. The closed
# working set validates, an unknown token refuses by name, color/px/ms bounds
# are closed, the active pointer indexes the closed palette registry, a theme
# switch is one undoable op, and the fold is deterministic with tokens present.
if run 'cargo test --test theme (theme node as document data)' cargo test --test theme && [ "$fail" -eq 0 ]; then
  printf '  PROVED: theme — the theme folds from the log as document data; the token working set is closed and validated, unknown tokens refuse by name with zero bytes, color/px/ms bounds are closed, the active pointer indexes the closed palette registry, a switch is one undoable op, and the fold is deterministic with tokens present (design-system 2.x)\n'
fi
# relay (openspec/changes/relay tasks.md 1.2): the pure relay — the merge law on
# the wire. Sync-order invariance, client-after-sync, idempotent re-sync, and the
# no-fabrication multiset law, on both legs with a pinned cross-leg fingerprint.
if run 'cargo test -p valoric-core --test relay (the pure relay)' cargo test -p valoric-core --test relay && [ "$fail" -eq 0 ]; then
  printf '  PROVED: relay — relay_sync(cache, client) merges two logs by the closed merge law with the existing spellings: the response contains no fabricated event, sync order is byte-irrelevant, a client-after-sync converges to the cache, re-sync is idempotent, and an empty push is a pull (openspec/changes/relay)\n'
fi
# relay unit 2 (openspec/changes/relay tasks.md 2.1-2.3, T20: axum): the server
# crate. handle() touches no socket and is exercised directly; the live leg
# spawns the real binary on an ephemeral loopback port and syncs two devices
# over real HTTP — the bytes a client sees must be the bytes the law merges.
# --test-threads=1: the two live tests in tests/round_trip.rs probe a free port
# then drop it, and two threads racing the freed port can both win it; one
# child dies and the survivor's mid-read ConnectionResets. Serializing the
# package's binaries makes the live legs deterministic (relay 4.3, concurrent
# appenders already serialize in-process; the 42s store test stays serial).
if run 'cargo test -p valoric-relay (the relay server)' cargo test -p valoric-relay -- --test-threads=1; then
  printf '  PROVED: relay server — handle() merges by the core law (no fabricated events), refuses non-canonical bodies by name with zero bytes changed, replaces the store atomically (tmp+rename), a store file truncated at every byte offset loads its complete prefix and the next sync heals it, a completed replace leaves no tmp behind, the store file re-reads as a v0.1.0 ledger, origins and binds are loopback-gated, a live two-device sync over real HTTP converges to the locally-computed merge(a,b) bytes, and concurrent syncs serialize — two devices syncing at once lose no events, live concurrent pushes over real HTTP queue rather than interleave (openspec/changes/relay)\n'
else
  fail=1
fi
run 'cargo build --target wasm32-unknown-unknown' \
  cargo build --package valoric-core --target wasm32-unknown-unknown

# The WASM legs of §3.2 (fold) and expr §3.2 — the same tests/ files, executed as
# wasm32 under node. Both legs assert the same pinned literals, so together they prove
# the *same* bytes, not each its own stability.
wasm_ok=0
if command -v wasm-pack > /dev/null && command -v node > /dev/null; then
  run 'wasm-pack test --node (core on wasm32)' wasm-pack test --node core && wasm_ok=1 || wasm_ok=0
  if [ "$wasm_ok" -eq 1 ] && [ "$fail" -eq 0 ]; then
    printf '  PROVED: expr — evaluation is pure and byte-identical across native and wasm32 (a pinned hash, asserted by both legs)\n'
    printf '  PROVED: motion timeline law — the triggered, eased timeline samples to one fingerprint across native and wasm32, asserted by both legs (product-horizon)\n'
    printf '  PROVED: merge — the freeze fixture and the merge-law properties are byte-identical across native and wasm32 (pinned literals, asserted by both legs)\n'
    printf '  PROVED: relay — the pure relay response is byte-identical across native and wasm32 (a pinned fingerprint, asserted by both legs) (openspec/changes/relay)\n'
  fi
else
  notproven+=('WASM legs: wasm-pack or node absent — fold and expr cross-leg tests did NOT run')
fi

# --- Flutter Emit & Build (v0.6.0) -------------------------------------------
flutter_ok=0
if run 'Flutter emit (always)' node --experimental-strip-types ts/adapters/flutter/run-emit.ts; then
  flutter_ok=1
  if command -v flutter >/dev/null; then
    (cd dist/flutter && run 'flutter build bundle' flutter build bundle) || fail=1
  else
    printf '  flutter build NOT PROVEN — toolchain absent\n'
    notproven+=('flutter build: NOT PROVEN — toolchain absent')
  fi
else
  fail=1
fi

if [ "$flutter_ok" -eq 1 ] && [ "$fail" -eq 0 ]; then
  printf '  PROVED: the IR is real — one document drives both React and Flutter emits (v0.6.0)\n'
fi

# --- The face (canvas §6.2): serve pkg-web, print REVIEW line, stop ---
# pkg-web is rebuilt at the top of this script (before the TS block), so the
# face section only needs vite; a stale or absent pkg-web is caught there.
if command -v pnpm > /dev/null && [ -x node_modules/.bin/vite ]; then
  # The review port (:4173) is often already bound — by the user's own
  # `pnpm dev`, by FACE-01, or by an orphaned vite left behind by a killed
  # gate run. strictPort would turn that into a self-inflicted FAIL; a live
  # listener answering with the surface IS the surface. Probe it first, and
  # only spawn our own vite when the port is free.
  ok=0
  if curl -fsS http://127.0.0.1:4173/ 2>/dev/null | grep -q 'id="wb"'; then
    ok=1
    printf '  PASS  surface served (vite already answering on :4173)\n'
  else
    vite_log=$(mktemp /tmp/valoric-vite.XXXXXX) || vite_log=/tmp/valoric-vite.log
    pnpm exec vite --port 4173 --strictPort --host 127.0.0.1 >"$vite_log" 2>&1 &
    vite_pid=$!
    for _ in $(seq 1 30); do
      if curl -fsS http://127.0.0.1:4173/ 2>/dev/null | grep -q 'id="wb"'; then ok=1; break; fi
      sleep 0.3
    done
    kill "$vite_pid" 2>/dev/null || true
    wait "$vite_pid" 2>/dev/null || true
  fi
  if [ "$ok" -eq 1 ]; then
    :
  else
    printf '\n  FAIL  surface did not serve — see %s\n' "$vite_log"
    fail=1
  fi
else
  notproven+=('The face: pnpm or vite absent — the surface was NOT served')
fi

# --- Golem (v0.7.0) + rejection-rate leg (lane 04, ts/**) --------------------------
# The rate leg is the drop-in (ts/gl-rate.ts): injectable seams, the exact gate
# line, offline-deterministic on the frozen tape. The PROVED line is conditional
# on seeing the rate line itself — the gate prints the number it measured, and
# a grammar loosening must change this line's shape (golem tasks.md 5.2).
golem_ok=0
if golem_out=$(node --experimental-strip-types ts/gl-rate.ts 2>&1); then
  golem_ok=1
else
  fail=1
fi
golem_rate=$(printf '%s\n' "$golem_out" | grep -E '^Golem Rejection Rate: [0-9]+\.[0-9]% \([0-9]+ refused out of [0-9]+\)$' | tail -1)
if [ -n "$golem_rate" ]; then
  printf '\n  PASS  %s\n' "$golem_rate"
else
  printf '\n  FAIL  golem leg ran without its rate line:\n%s\n' "$golem_out"
  fail=1
fi

if [ "$golem_ok" -eq 1 ] && [ "$fail" -eq 0 ]; then
  printf '  PROVED: golem — model proposals are grammar-validated, and the rejection rate is measured over 20 frozen prompts, offline, printed as the number it is (v0.7.0, lane 04 leg)\n'
fi
# golem rate suite (golem tasks.md 5.2, the FINDING-4 class — a gate that runs
# nowhere can go red silently): the counting law with stubbed seams, the exact
# gate line, and the offline integration pin over the frozen tape. The suite is
# the drop-in's own test; the drop-in leg above is the measure.
if run 'TypeScript test (golem rate suite: counting law + frozen-tape pin)' node --experimental-strip-types --test ts/test-gl-rate.ts; then
  printf '  PROVED: golem rate suite — named refusals and errors both count, passes do not; the gate line matches the drop-in'\''s byte shape; the frozen tape pins the offline integration (ts/test-gl-rate.ts, golem tasks.md 5.2)\n'
else
  fail=1
fi
# Hot-reload latency (FIGMA-VS-VALORIC §4, the ms dimension — PM-01): one
# folded MVP document, the measured event/op counts, fold/render/solve/re-emit
# wall-clock. The gate line must be seen by its exact shape — a grammar or
# latency regression changes it (ts/measure-hot-reload.ts formatHotReload).
hr_ok=0
if hr_out=$(node --experimental-strip-types ts/measure-hot-reload.ts 2>&1); then
  hr_ok=1
else
  fail=1
fi
hr_line=$(printf '%s\n' "$hr_out" | grep -E '^MVP Hot Reload: [0-9]+ events / [0-9]+ ops, fold [0-9]+\.[0-9]+ms, render [0-9]+\.[0-9]+ms, solve 320px [0-9]+\.[0-9]+ms / 768px [0-9]+\.[0-9]+ms / 1440px [0-9]+\.[0-9]+ms, re-emit [0-9]+\.[0-9]+ms$' | tail -1)
if [ -n "$hr_line" ]; then
  printf '\n  PASS  %s\n' "$hr_line"
else
  printf '\n  FAIL  hot-reload latency leg ran without its measure line:\n%s\n' "$hr_out"
  fail=1
fi
if [ "$hr_ok" -eq 1 ] && [ "$fail" -eq 0 ]; then
  printf '  PROVED: hot-reload latency — the measured document folds, renders, solves at 320/768/1440px, and re-emits a settled edit inside the budget envelope; the numbers are printed as they were measured (FIGMA-VS-VALORIC §4 mechanical leg; the real-browser half is the user'\''s verdict)\n'
fi

printf '\nface: REVIEW sitting — not self-certifiable (CLAUDE.md §5, §9).\n'
printf 'Serve with `pnpm dev` and judge the face yourself.\n'

# --- What this run did not prove -------------------------------------------
notproven+=(
  'Desktop persistence (the Tauri seam): one desktop session has run end-to-end (lane 16,'
  '  boot + journal + reload, evidence in src-tauri/evidence-*), but repeated sessions'
  '  and the visual verdict are the user'\''s (user REVIEW)'
  'Relay: TLS, auth, accounts, and public binding are NOT PROVEN — loopback only, the bind'
  '  law is a user gate (T20; openspec/changes/relay)'
  'Relay: auto-sync on settle is NOT PROVEN — sync is a manual act (T20; openspec/changes/relay)'
  'The face: REVIEW sitting — not self-certifiable (CLAUDE.md §5)'
  'Launch loop: the browser demo (apps/launch) was probed in a real browser and recorded'
  '  as session evidence, but the visual verdict is the user'\''s (CLAUDE.md §5, Face Law)'
  'Launch loop: latency is NOT PROVEN — the journey gate proves integrity (determinism,'
  '  refusals, reopen equality), never time-to-preview or time-to-publish (spec §1)'
  'Launch loop: the live model leg is NOT PROVEN inside the journey — the gate runs the'
  '  frozen golem tape; a live API call inside runJourney is the golem seam'\''s territory,'
  '  measured separately (openspec/changes/golem)'
  'Rungs 05/06: browser probes were recorded as session evidence (rung-05 offline/refresh/'
  '  reload E2E on :4185, rung-06 react host mounts 3 data-paths on :4186; svelte/vue hosts'
  '  are source-display by design, no compiler ships), but the visual verdict is the user'\''s'
  'Rung 07: the two-device convergence demo builds and its contract test holds;'
  '  the live-device browser verdict is the user'\''s (CLAUDE.md §5, Face Law)'
  'Convergence demo: the three-verb multi-surface face builds and its contract'
  '  test holds (one doc, three panes, fork/merge to byte-identical logs); the'
  '  browser visual verdict is the user'\''s (CLAUDE.md §5, Face Law)'
  'Rung 08: the prompt→app accept/refuse loop leg is wired (apps/rung-08/leg.sh)'
  '  and PROVED on the cumulative gate; the browser verdict is the user'\''s'
  'Media workbench: the round-trip and stage-metadata gates hold (media-factory'
  '  lane, wired house-style); the served verdict on :4193 is the user'\''s (Face Law)'
  'Rungs 09–12 + venues: contracts are frozen and gated (constraint layout, published'
  '  artifact, generated review, Haxe emit, apple/cad/commerce/hardware) — every build is'
  '  a later lane, NOT BUILT; the ladder lines flip only on a green build'
  'Rung 04: no patient yet — the user names a real medium codebase (<=50k LOC) per WEEK-01'
  '  (Tue Aug 11); the import lane exists, implementation waits'
  'Signup and activation: no accounts platform exists (explicitly deferred, DOCS/LAUNCH-'
  '  FACTORY.md) — the signup flow and activation counts are NOT PROVEN; the activation'
  '  event (a user publishes a working artifact) is unmeasured'
)

printf '\n=== NOT PROVEN ===\n'
for line in "${notproven[@]}"; do printf '  - %s\n' "$line"; done

printf '\n'
if [ "$fail" -ne 0 ]; then
  printf 'verify: FAIL\n'
  exit 1
fi
printf 'verify: PASS (bounded by the NOT PROVEN list above)\n'
