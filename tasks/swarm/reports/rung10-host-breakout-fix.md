# Rung-10 host-page breakout P1 — found + fixed red-first (2026-08-08 ~00:56)

**Class:** the `</script>` breakout (same class rung-12's host.ts escapes with
`\u003c`). **Surface:** the closed rung-10 pack seam, `apps/rung-10/pack.ts`
`buildHostPage`.

## The defect (proven)

`buildHostPage` interpolated artifact asset paths RAW into the emitted
`<script src="./...">` tags and the `<title>` interpolation. A lying
artifact (an unpack whose manifest is attacker-controlled bytes) could
declare an asset path like:

```
x.jsx</script><script>alert(1)</script>y=".jsx
```

and the emitted host page carried the breakout verbatim:

```
<script type="module" src="./x.jsx</script><script>alert(1)</script><script>y=".jsx"></script>
```

The path passed the `.jsx` filter, the payload landed in the served HTML —
markup injection into a page built from artifact bytes alone. The wave's
00:47 JSON.parse hardening (manifest region -> `publish_invalid_manifest`)
did not cover this second interpolation surface.

## The fix (red-first)

- New test in `apps/rung-10/test.ts` (the `</script>` class test): asserts
  the breakout never lands raw in the host page and the seam escapes it.
  Red before (probe proved the injection), green after.
- `escapeHtml()` at the seam in `pack.ts`: `<` `>` `"` escaped in every
  interpolated path and in the title fields, before the string is emitted.

## Gates

- `apps/rung-10/test.ts`: 10/10 (was 9/9 pre-fix).
- `bash apps/rung-10/leg.sh`: PROVED.
- oxlint: clean on both touched files.
- rung-10's eight declared task gates: all still exit 0 (re-run pre-tick).

## Ownership note (PM-03)

The fix touches `apps/rung-10/pack.ts` + `apps/rung-10/test.ts` (lane 05's
path) on a lane the wave closed at 00:42 and hardened at 00:47–48. Lane 05
or PM-03 records or reverts. No other rung-10 file was touched; the wave's
tick of tasks 4.1–4.8 stands (all eight gates verified exiting 0).

## NOT PROVEN / untouched

- The wave's live venue lanes (13/14/16) — yielded, zero bytes.
- The cumulative `./verify.sh` — tree not settled (wave mid-venues).
- Visual verdicts — the user's.
