# Proposal: ui-architectural-overhaul — Constructive Data Modeling, SVG Glyphs, & D24 Surface Polish

> **Status:** proposed 2026-08-10.
> **Named by:** `CLAUDE.md` §4 (Constructive Data Modeling), `GEMINI.md` §1 & §4 (D24 Three-Page Surface Layout), `DESIGN.md` §Face Law.
> **Depends on:** `ts/workspace/shell.ts`, `ts/workspace/edit-inspector.ts`, `ts/workspace/edit-layers.ts`, `ts/workspace/shell.css`.

## Strongest objection

The UI controls in the Layers and Inspector panels previously relied on raw ASCII/Unicode buttons (`↑`, `↓`, `✕`, `◆`) and unstyled `<div>No selection</div>` fallback text. Furthermore, default element instantiation permitted zero-width or micro-sized `1x1` boxes (e.g. `box-1 1x1`). Bypassing constructive bounds checking at the field commit boundary allows invalid zero-size states to slip through, degrading developer trust and breaking the Face Law (`CLAUDE.md` §9).

## Why

The Face Law (`CLAUDE.md` §9) dictates that the application surface must hold up beside professional design tools like Figma, Resolve, or Linear. Constructive Data Modeling (`DOCS/CONSTRUCTIVE_MODELING.md`) requires that invalid states (`w <= 0`, `h <= 0`) are physically unrepresentable by construction.

This change locks in:
1. Constructive layout bounds (`w >= 16px`, `h >= 16px`) across all inspector commit paths (`FIELD_BOUNDS`).
2. High-precision SVG icon controls (`ChevronUp`, `ChevronDown`, `Trash`, `Keyframe`, `EmptyInspector`, `Box`) replacing raw text symbols in `rowBtn`.
3. A styled empty-state container (`.inspector-empty-card`) and tokenized layer row items (`.layer-row`, `.layer-row-actions`) using closed design tokens (`DESIGN.md`).

## What this refuses

- **No unstyled raw text fallbacks.** Panels must render structured empty states or active inspector forms using design system tokens (`refuse_unstyled_inspector`).
- **No 1x1 or zero-size box instantiation.** Element dimensions must enforce positive minimum bounds (`min: 16px`) at the edit seam (`refuse_invalid_box_bounds`).
- **No inline unicode symbol controls.** Action buttons in side panels must use proper SVG icons with accessible titles and ARIA attributes (`refuse_ascii_controls`).

## Evidence today

- **FACT:** `FIELD_BOUNDS` in `ts/workspace/edit-inspector.ts` now enforces `min: 16` for `w` and `h`.
- **FACT:** `glyph()` in `ts/workspace/shell.ts` includes `ChevronUp`, `ChevronDown`, `Trash`, `Keyframe`, `EmptyInspector`, and `Box` SVG icons.
- **FACT:** `shell.css` contains tokenized rules for `.layer-row`, `.row-btn`, and `.inspector-empty-card`.
- **GATE:** `verify.sh` passes linting, typechecking, wasm integration, and unit tests.
