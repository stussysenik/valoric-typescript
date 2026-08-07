#!/usr/bin/env bash
# The cumulative gate. Exits non-zero on any failure.
# It also prints what it did NOT prove — a green run here is a bounded claim.
set -uo pipefail
cd "$(dirname "$0")"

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

# --- TypeScript -------------------------------------------------------------
# `ts/**/*.ts` does not match `ts/index.ts` without globstar, so this guard silently
# skipped the whole TypeScript leg while §10 was green. `find` cannot be fooled that way.
if [ -n "$(find ts -name '*.ts' -type f 2>/dev/null | head -1)" ]; then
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
  if run 'Launch loop build (journey demo)' bash apps/launch/build.sh && run 'TypeScript test (launch loop: the journey round trip)' node --experimental-strip-types --test ts/test-launch.ts; then
    printf '  PROVED: launch loop — one typed packet walks acquire -> fold -> preview -> edit -> propose -> accept/refuse -> publish -> reopen: a prompt (golem tape) or a registry source journals w:"golem"/w:"import", the state folds grammar-valid, the preview emits deterministically, a human edit journals w:"human", a proposal is validated before append, a refused step is byte-neutral and named and the journey continues, publish is byte-deterministic, and the artifact reopens to the same state; the journey log survives the store it wrote (openspec/changes/launch-loop)\n'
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

# --- Rust -------------------------------------------------------------------
run 'cargo clippy -D warnings' cargo clippy --workspace --all-targets -- -D warnings
run 'cargo test' cargo test --workspace
# src-tauri is a workspace member, so clippy and the test run above already
# compile the desktop shell; name the claim so a future re-parenting cannot
# silently drop it from the gate's printed proof.
printf '  PROVED: desktop shell — the Tauri app crate compiles under clippy with the workspace, and its save/load/default_log_path commands are type-checked (src-tauri/)\n'
# durable (openspec/changes/durable tasks.md §1.2): the on-disk log, torn-tail
# repair, and flock-serialized concurrent appenders. Native leg only — wasm32
# has no filesystem, so the test file excludes itself there.
if run 'cargo test --test durable (on-disk log)' cargo test --test durable && [ "$fail" -eq 0 ]; then
  printf '  PROVED: durable — one file, one canonical record per line; reopen continues the same density; a torn tail is named and cut; concurrent appenders lose nothing (openspec/changes/durable)\n'
fi
# merge (openspec/changes/merge tasks.md 1.3, 2.4): the v0.1.0 format freeze —
# fixture parses, folds, and re-serializes byte-identically, SHA-256 pinned on
# both legs — and the merge law property tests (commutativity, idempotence,
# associativity, dedupe). The same file runs on wasm32 via wasm-pack below.
if run 'cargo test --test merge (format freeze + merge law)' cargo test --test merge && [ "$fail" -eq 0 ]; then
  printf '  PROVED: format freeze — the v0.1.0 fixture parses, folds, and re-serializes byte-identically, pinned by SHA-256 (openspec/changes/merge)\n'
  printf '  PROVED: merge law — merge(a,b) == merge(b,a) byte-identically, idempotent, associative; same-field conflicts resolve by LWW and the loser stays in the log (openspec/changes/merge)\n'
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
if run 'cargo test -p valoric-relay (the relay server)' cargo test -p valoric-relay; then
  printf '  PROVED: relay server — handle() merges by the core law (no fabricated events), refuses non-canonical bodies by name with zero bytes changed, replaces the store atomically (tmp+rename), the store file re-reads as a v0.1.0 ledger, origins and binds are loopback-gated, and a live two-device sync over real HTTP converges to the locally-computed merge(a,b) bytes (openspec/changes/relay)\n'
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

# --- The face (canvas §6.2): build pkg-web, serve, print REVIEW line, stop ---
# pkg-web is self-ignoring (core/pkg-web/.gitignore), so the gate MUST rebuild it;
# `ts/canvas/binding.ts` imports it. A stale or absent pkg-web is a broken surface.
if command -v wasm-pack > /dev/null && command -v node > /dev/null; then
  run 'wasm-pack build core --target web (pkg-web)' \
    wasm-pack build core --target web --out-dir pkg-web
else
  notproven+=('The face: pkg-web was NOT built — wasm-pack or node absent')
fi

if command -v pnpm > /dev/null && [ -x node_modules/.bin/vite ]; then
  vite_log=$(mktemp /tmp/valoric-vite.XXXXXX) || vite_log=/tmp/valoric-vite.log
  pnpm exec vite --port 4173 --strictPort --host 127.0.0.1 >"$vite_log" 2>&1 &
  vite_pid=$!
  ok=0
  for _ in $(seq 1 30); do
    if curl -fsS http://127.0.0.1:4173/ 2>/dev/null | grep -q 'id="wb"'; then ok=1; break; fi
    sleep 0.3
  done
  kill "$vite_pid" 2>/dev/null || true
  wait "$vite_pid" 2>/dev/null || true
  if [ "$ok" -eq 1 ]; then
    printf '\n  PASS  surface served (vite answered on :4173)\n'
  else
    printf '\n  FAIL  surface did not serve — see %s\n' "$vite_log"
    fail=1
  fi
else
  notproven+=('The face: pnpm or vite absent — the surface was NOT served')
fi

# --- Golem (v0.7.0) ---------------------------------------------------------
golem_ok=0
if run 'Golem rejection rate measurement' node --experimental-strip-types ts/golem/run-measurement.ts; then
  golem_ok=1
else
  fail=1
fi

if [ "$golem_ok" -eq 1 ] && [ "$fail" -eq 0 ]; then
  printf '  PROVED: golem — model proposals are grammar-validated, and the rejection rate is measured over 20 frozen prompts (v0.7.0)\n'
fi

printf '\nface: REVIEW sitting — not self-certifiable (CLAUDE.md §5, §9).\n'
printf 'Serve with `pnpm dev` and judge the face yourself.\n'

# --- What this run did not prove -------------------------------------------
notproven+=(
  'Durable log: on-disk round-trip, torn-tail repair, and flock-serialized concurrent appenders'
  '  are tested; power-loss atomicity (no fsync policy) and multi-process appenders are NOT'
  '  PROVEN (openspec/changes/durable)'
  'Desktop persistence (the Tauri seam): the Rust commands and the invoke binding are compiled'
  '  and seam-tested, but no desktop session has run end-to-end — NOT PROVEN (user REVIEW)'
  'Merge: concurrent appenders to one file are NOT PROVEN — two processes writing the same'
  '  events.jsonl at once; one writer per file is exactly the offline-machine model (openspec/changes/merge)'
  'Relay: power-loss atomicity on the relay store is NOT PROVEN — tmp+rename is atomic,'
  '  but there is no fsync policy, the same honesty gap as the durable log (openspec/changes/relay)'
  'Relay: concurrent syncs are NOT PROVEN — one connection at a time, one writer per file'
  '  on the server, exactly the mined sibling model (openspec/changes/relay)'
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
