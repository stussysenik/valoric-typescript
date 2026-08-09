# Tasks: harness-spot

Slice 1 is the NLPCLI wedge over existing machinery — a seam, not a phase. Lane 04 owns
`ts/harness/**`; lane 01 owns the change documents. Each task is red-first, one-slice
sized (at most five touched files), and closes with a headless Verify. The state queue
is untouched: haxe-unification 1.3 stays next[0]; rung-04 first patient stays next[1].

- [ ] 1.1 Process log: append-only entries `{seq, mode, intent, inputs, outputs,
      gateResult|refusal}` with a deterministic fold and a named rewrite refusal
      (`log_readonly`), in `ts/harness/log.ts`.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/harness/test-log.ts && pnpm check'`
  - The gate does not prove replay across process restarts — durability is a follow-on
    delta.

- [ ] 1.2 Intent parser: closed vocabulary → `Intent(verb, args)` or a named refusal
      (`intents_unknown`, `intents_ambiguous` with the one clarifying question), in
      `ts/harness/intent.ts`.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/harness/test-intent.ts && pnpm check'`
  - The gate does not prove freeform natural-language parsing — that is the NL-boundary
    delta.

- [ ] 1.3 Mode contract: the session opens with the mode profile (sourced from
      `tasks/modes.ts`) rendered into the log's opening entry; a discovered loss appends
      before the report; an undeclared mode refuses with `mode_unknown`.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/harness/test-modes.ts && pnpm check'`
  - The gate does not prove the profile matches an actual agent session — the contract
    is recorded, not policed, in slice 1.

- [ ] 1.4 Dispatch seam: each intent maps to an existing verb or gate — `verify` runs the
      named gate script, `status` folds `tasks/state.json`, `deliver` calls the existing
      emit/pack paths — with no new behavior.
  - Verify: `bash -lc 'node --experimental-strip-types --test ts/harness/test-dispatch.ts && pnpm check'`
  - The gate does not prove a real gate run end-to-end — task 1.5 closes that.

- [ ] 1.5 CLI entry: `ts/harness/cli.ts` — a valid utterance dispatches and exits 0; an
      unknown utterance refuses by name and exits non-zero.
  - Verify: `bash -lc 'node --experimental-strip-types ts/harness/cli.ts status && ! node --experimental-strip-types ts/harness/cli.ts "make it purple" && pnpm check'`
  - The gate does not prove the visual verdict — the face stays the user's act (Face Law
    §9).
