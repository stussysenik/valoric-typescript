# Rung 08 — agent-built app from a prompt, the decent state

Gate rule: a task closes only when its `Verify:` command exits 0. Red
first. No task touches `verify.sh` (lane 26 owns it — the rung leg is
delivered as a checkpoint note for PM-01 to wire, PROTOCOL §3),
`tasks/state.json`, `tasks/session.log`, or another rung's files.

## 1. The change is written

- [x] 1.1 Proposal, spec, and tasks written: the prompt corpus, the
      propose → validate → accept | refuse loop, the deterministic emit,
      and the reopen round trip, each with named refusals and a gate.
  - Verify: `bash -lc 'test -f openspec/changes/rung-08/proposal.md && test -f openspec/changes/rung-08/tasks.md && test -f openspec/changes/rung-08/specs/roundtrip/spec.md'`

## 2. The prompt corpus and the propose leg

- [x] 2.1 `apps/rung-08/` ships a prompt corpus (>= 1 prompt naming a
      whole app in the numeric IR: layout, fields, <= 1 wire, <= 1 motion)
      and the propose leg: `propose` against a blank log with the frozen
      tape fallback, deterministic under node.
  - Verify: `bash -lc 'test -d apps/rung-08 && grep -q rung-08 apps/rung-08/index.html && node --experimental-strip-types --test apps/rung-08/test.ts'`
- [x] 2.2 The red-first repro test exists and fails red before the rung
      code lands: `apps/rung-08/test.ts` asserts the full round trip
      (propose → refuse byte-neutral → accept one-gesture → fold
      grammar-valid → deterministic emit → reload byte-identical →
      undo/redo survive).
  - Verify: `bash -lc 'test -f apps/rung-08/test.ts && grep -q rung08 apps/rung-08/test.ts'`

## 3. The accept/refuse loop

- [x] 3.1 A refused proposal changes zero bytes and names the construct
      (closed grammar names); a prose-only model output is refused as
      `rung08_prose_only`.
  - Verify: `node --experimental-strip-types --test apps/rung-08/test.ts`
- [x] 3.2 An accepted proposal journals as ONE `w:"golem"` gesture
      (mark_open..mark_close, mvp law); the folded state passes
      `validateState`; the DAG holds undo/redo across the accept.
  - Verify: `node --experimental-strip-types --test apps/rung-08/test.ts`

## 4. The emit and the reopen

- [x] 4.1 `emitReactFiles` over the accepted state is deterministic
      (identical state → identical bytes) and the emitted app runs.
  - Verify: `node --experimental-strip-types --test apps/rung-08/test.ts`
- [x] 4.2 Reload replays byte-identically and boots clean (T23); the
      emitted artifact reopens to the same folded state it shipped from.
  - Verify: `node --experimental-strip-types --test apps/rung-08/test.ts`

## 5. Browser E2E and the T29 record

- [x] 5.1 The rung app builds and serves mechanically (HTTP 200, host
      page); a browser probe is recorded as session evidence: prompt →
      propose → refuse (byte-neutral) → accept → emitted app runs →
      reload replays. The verdict stays the user's.
  - Verify: `bash -lc 'test -d apps/rung-08/dist && grep -q rung-08 apps/rung-08/index.html'`
- [x] 5.2 The T29 record states which way the discipline gate went
      (raw discipline held, or `rung08_langgraph_required` named) and the
      leg is delivered to PM-01 as a checkpoint note for the `verify.sh`
      wiring (`PROVED: rung 08 —` line).
  - Verify: `bash -lc 'grep -q rung-08 tasks/swarm/budget/agent-09.json'`
