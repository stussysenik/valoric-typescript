# Valoric TypeScript

One IR accepts edits by pointing, wiring, and describing motion.

**Reviewed 2026-11-27** · 2026-08-02 → 2026-11-16 · 172 commits

- **What it is** — TypeScript harness around a Rust/WASM kernel, Vite studio, Tauri shell, and a 25-rung app ladder.
- **Focus** — Makes three editing verbs act on one document with no export step between them.
- **Learning outcome** — Generate an app and watch grammar, byte-identical replay, viewport, token, and named-refusal gates judge it.
- **Innovation** — The contract is falsifiable: any bridge or sync added to make the verbs agree is a feature not built, and gates probe a pinned sibling snapshot rather than a moving path.
- **Build** — 106 days, 172 commits

## Screenshots / evidence

![Rung 05 data-backed list replayed byte-identically](tasks/rung05-final-e2e-t1.png)

Captured end-to-end list with a named refusal on failed refresh.

## Run

```bash
pnpm install
pnpm check
npx tsx ts/test.ts
npx tsx ts/test-breakterapy-catalog.ts
bash verify.sh
pnpm dev
pnpm tauri
```

## Details

- Closed tokens: 12 colors, 6 type sizes, 9 spacing values, 5 radii, 5 motion durations.
