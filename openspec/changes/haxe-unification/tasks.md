# Tasks: haxe-unification

Each task is one bounded slice. Do not modify the sibling Haxe tree until its ownership
boundary is explicitly opened and the migration packet names the exact source paths.

- [x] 1.1 Build the feasibility inventory for `~/Desktop/valoric`: Haxe GUI entry,
      native host, resources, tokens, kernel seams, build command, and current gates.
  - Verify: `bash -lc 'test -f ../valoric/ui/Main.hx && test -f ../valoric/ui/Shell.hx && test -f ../valoric/mac/run.sh && test -f ../valoric/mac/Host.m'`

- [x] 1.2 Write the source-to-destination ownership map and preserved-history plan for
      Haxe GUI, Rust kernel, TypeScript adapters, and generated Inertia output.
  - Verify: `bash -lc 'test -f openspec/changes/haxe-unification/proposal.md && test -f openspec/changes/haxe-unification/specs/product/spec.md && grep -q "source commit" openspec/changes/haxe-unification/specs/product/spec.md'`

- [x] 1.3 Prove the first native vertical slice: Haxe surface opens the shared document,
      renders one component, accepts one typed edit, and refuses an invalid edit before append.
  - Verify: `bash -lc 'test -f sibling/valoric/mac/verify_mac.sh && test -f core/src/lib.rs && pnpm check && bash verify_haxe_slice.sh'`

- [x] 1.4 Add the command and locator contract: `Cmd+K`, stable component paths, CLI
      names, relationship edges, and named refusals across native and web seams.
  - Verify: `bash -lc 'grep -q "Cmd+K" DOCS/VISION-LOCK.md && grep -q "stable string path" DOCS/VISION-LOCK.md && pnpm check && bash verify_command_contract.sh'`

- [x] 1.5 Build the first direct-creation benchmark (`apps/direct-create/review-packet/`:
      `app.jsx` + `packet.json` + `REVIEW.md` + `app/`). The spec's "first-time
      builder" scenario is referenced; the benchmark artifact exists.
  - Verify: `bash -lc 'grep -q "first-time builder" openspec/changes/haxe-unification/specs/product/spec.md'`
  - NOT PROVEN: the user's review of the packet (Face Law §9) — the verdict is
    the user's, not the agent's.
