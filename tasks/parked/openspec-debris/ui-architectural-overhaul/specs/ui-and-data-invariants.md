# Specification: UI & Data Invariants (ui-architectural-overhaul)

## 1. Constructive Layout Invariants

- **Minimum Dimension Gate:** Any box or node field commit on `w` or `h` MUST enforce `FIELD_BOUNDS.min >= 16px`. Commits below 16px MUST trigger a named refusal (`edit_inspector_out_of_bounds`) and leave state byte-identical.
- **Default Instantiation:** New box nodes added via `addRow` MUST default to `{ x: 96, y: 96, w: 240, h: 160 }` to ensure visibility and valid canvas placement.

## 2. Icon & Action Control Seams

- **SVG Glyphs:** All layer row actions (Move Up, Move Down, Delete Row, Keyframe Placement, Remove Track) MUST be rendered using SVG glyph primitives.
- **Button Tokens:** Action buttons MUST carry `.row-btn` styling with hover feedback, smooth transition curves (`var(--motion-fast)`), and danger highlights for delete actions (`.row-btn.danger`).

## 3. Surface & Inspector Panel Rendering

- **Empty State Card:** When `selection` is `null`, the Inspector panel MUST render `.inspector-empty-card` with an icon, title, and descriptive text explaining how to inspect elements.
- **D24 Alignment:** Toolbar controls MUST remain clustered into Primary/Frame (Left), View/Canvas (Center), and Intelligence/System (Right) groups per `GEMINI.md`.
