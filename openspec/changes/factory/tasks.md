# Tasks: factory

- [x] 1.1 Add `tasks/factory.ts` with status, selector resolution, declared-gate execution,
      and synchronized completion records.
  - Acceptance: ambiguous selectors and failed gates are byte-neutral; successful close
    updates the checklist, state gate, and both machine-readable session records.
  - Verify: `node --experimental-strip-types --test ts/test-factory.ts`

- [x] 1.2 Add a cumulative factory gate to `verify.sh` and document the operator loop.
  - Acceptance: the factory's own test is always run by the cumulative gate and the
    pickup docs show the close command without implying visual approval.
  - Verify: `./verify.sh`
