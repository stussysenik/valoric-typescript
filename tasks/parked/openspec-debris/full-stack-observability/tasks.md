# Tasks: full-stack-observability

One task is one red-first slice. No task claims the next layer until its gate prints the
evidence and its `NOT PROVEN` list.

- [x] 1.1 Write the executable storyboard schema and the direct-create fixture. The
      fixture SHALL name windows, typed actions, preconditions, expected events, and
      evidence fields.
  - Verify: `node --experimental-strip-types --test ts/observability/test-storyboard.ts`

- [x] 1.2 Add the trace envelope at the existing command/event seam. Preserve canonical
      event bytes; expose correlation id, command, window, refusal, and fingerprints.
  - Verify: `node --experimental-strip-types --test ts/observability/test-trace.ts`

- [x] 1.3 Add the red-first persistence bridge test: append, persist, reload, fold, and
      publish must agree; invalid input must leave zero bytes.
  - Verify: `node --experimental-strip-types --test ts/observability/test-persistence-bridge.ts`

- [x] 1.4 Add rapid interaction and duplicate-delivery stress tests for the web seam.
      Use deterministic clocks and fixture ids; do not use sleeps or external services.
  - Verify: `node --experimental-strip-types --test ts/observability/test-stress.ts`

- [x] 1.5 Add the Haxe adapter contract fixture and parity gate. The fixture may target the
      pinned `sibling/valoric` snapshot, but must not turn the sibling into a build
      dependency before the boundary is proved.
  - Verify: `bash verify_haxe_command_parity.sh`

- [ ] 1.6 Add the explicit macOS target packet: `native/Valoric.xcodeproj`, the `Valoric`
      scheme, thin `Host.m`, reproducible Haxe/resource assembly, and the pinned Rust/WASM
      package. The host SHALL own no document state.
   - Acceptance: FlowDeck discovers the target without flags; the target builds and opens
     the bundled face; a missing face or command registry is a named refusal.
   - Verify: `flowdeck config get --json && flowdeck context --json && flowdeck build`
   - Files: `native/**`, `openspec/changes/full-stack-observability/design.md`

- [ ] 1.7 Add the shared native/web command envelope and one transport parity fixture.
      Route one edit through the Rust/WASM adapter in both transports; compare event bytes,
      refusal names, persisted bytes, fold fingerprints, and publish bytes.
   - Acceptance: native and web differ only in transport/capture paths; invalid input is
     byte-neutral in both.
   - Verify: `node --experimental-strip-types --test ts/observability/test-native-parity.ts`
   - Files: `ts/observability/**`, `native/**`, `tests/native/**`

- [ ] 1.8 Add the FlowDeck storyboard capture protocol. Use
      `flowdeck config get --json` and `flowdeck context --json`; then use only FlowDeck
      for build, test, run, logs, accessibility tree, and screenshots. Missing
      target/config is a named refusal.
   - Acceptance: each native storyboard step has correlation id, window, command,
     screenshot, accessibility tree, log id, fingerprints, and outcome.
   - Verify: `bash verify_flowdeck_native.sh`
   - Files: `verify_flowdeck_native.sh`, `ts/observability/**`, `tasks/native/**`

- [ ] 1.9 Wire the cumulative gate and record the full trace report. Run `pnpm check`,
      the focused tests, and the cumulative suite only on a settled tree.
   - Acceptance: web-only green is not reported as native parity; every unavailable leg
     has a named `NOT PROVEN` line.
   - Verify: `pnpm check && ./verify.sh`
   - Files: `verify.sh`, `tasks/session.log`, `tasks/state.json`

## Explicitly deferred

- User visual verdict on web and Haxe faces.
- A second native renderer or a native-only document engine.
- Production reward economics, billing, and model training.
- Cross-machine offline convergence beyond the existing kernel gates.
