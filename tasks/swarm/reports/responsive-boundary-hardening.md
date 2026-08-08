# Responsive constraint boundary hardening

Date: 2026-08-08. This slice is static-reviewed only. Unit, cumulative, and
served-surface verification remain the user's act under `CODEX.md`.

## Claim

Responsive layout records have one closed schema and must target a rendered box.
Unknown constraint data must refuse before projection.

## Change

`ts/layout/responsive.ts` now rejects unknown constraint fields as
`layout_constraint_malformed`. The projection still uses the existing `min_w`,
`max_w`, `inset_l`, and `inset_r` vocabulary only. Duplicate object keys are
not representable in the `State` record and are therefore not claimed here.

`ts/test-responsive.ts` adds both refusal cases. No adapter, shell, or document
format code changed.

## NOT PROVEN

- `node --experimental-strip-types --test ts/test-responsive.ts` was not run.
- `pnpm check` and `./verify.sh` were not run.
- Browser, viewport, screenshot, and visual review were not run.
