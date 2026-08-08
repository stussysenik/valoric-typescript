# Responsive orphan constraint boundary

Date: 2026-08-08. This slice is static-reviewed only. Unit and served-surface
verification remain the user's act under `CODEX.md`.

## Claim

A responsive constraint must target a rendered box. A constraint for a missing
or non-rendered path is malformed and must not disappear during projection.

## Change

`ts/layout/responsive.ts` now indexes the scene's rendered paths before fitting
boxes. Any `layout:<path>` record without a matching scene box returns
`layout_constraint_malformed` at the original layout path. The existing
320/768/1440 fitting behavior is unchanged for matched paths.

`ts/test-responsive.ts` adds the refusal case.

## NOT PROVEN

- `node --experimental-strip-types --test ts/test-responsive.ts` was not run.
- `pnpm check` and `./verify.sh` were not run.
- Browser, viewport, screenshot, and visual review were not run.
