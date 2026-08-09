# DESIGN.md — The Core Interface & Systems Contract

The falsifiable claim: **every pixel the surface paints is `UI = f(theme, document)` — a token resolved from a named scale, never a literal invented at render time.** 

This document defines the comprehensive style, component architecture, and design specifications required to build the Valoric ecosystem. It adheres to the Addy Osmani agent-skills ecosystem for design operations (Figma Variables, Token Studio, and Storybook) and Matt Pocock's TypeScript paradigms for strict, type-safe implementations. 

## The "Two Doorways" Architecture (The Devtools Paradigm)

Valoric is fundamentally built around a **Two Doorways** paradigm. The UI must always provide the user with two symmetric ways to interact with the system, treating the application itself as a set of devtools for the underlying Document IR.

### Doorway 1: The Semantic / Visual Canvas
The "front door." This is where the user interacts with the system visually or via high-level semantic prompts. It is designed for fluid, generative workflows and direct manipulation.
* **The Launch Interfaces (Loop & Checkpoint):** Prompt-driven generation boundaries (`CHAT -> GENERATE`) where the user describes the intent.
* **The Visual Canvas:** The interactive `Design`, `Logic`, and `Motion` views where the user directly manipulates the rendered output. 

### Doorway 2: The Structural Devtools (The IR Inspector)
The "back door." The system must always expose the underlying machine-readable State and Intermediate Representation (IR). The user can drop into these devtools at any time to explicitly manipulate the data structure.
* **The Inspector & Layers Panels:** Provide exact structural control over the document tree. Changes here instantly reflect in Doorway 1.
* **The Timeline & State Graph:** Expose the exact execution ops, history journal, and motion curves in raw, editable formats.

---

## The Three Core Systems

The Valoric UI is composed of three primary systems that implement the Two Doorways paradigm. Any generated UI must strictly conform to these layouts:

### 1. System A: Valoric — Launch Loop (Media Factory)
The Media Factory is a professional-grade dark-mode interface designed for continuous generative pipelines without handoffs.
* **Left Rail (Pipeline):** 01 to 09 stages (Ingest, Editorial, Graphics, Audio, Review, Playout, Archive, Rights, QC).
* **Main Canvas (Production Round Trip):** Features a typed proposal boundary (`CHAT -> GENERATE`) with a prompt input and a primary "Propose" action (Doorway 1). The lower half displays the live document / editorial view (e.g. key-value pairs).
* **Right Rail (Document Status):** Tracks the fold (e.g., `VALID` canonical state / deterministic) and Provenance. This acts as the Devtools overlay (Doorway 2).

### 2. System B: Valoric — Launch Checkpoint
A minimalist, light-mode (or theme-adaptive) launchpad focused on rapid brief entry.
* **Subtitle:** "one user completes prompt -> edit -> agent -> history -> publish, on one document".
* **Layout:** A clean, centered flow containing previous prompt pills/chips (e.g. "a counter with one button that adds one"), a single active input field, and a primary dark "run" button.

### 3. System C: Valoric Workspace (Resolve D24 Model)
The ultimate unified workspace, structured around three dedicated modes (`Design`, `Logic`, `Motion`) powered by a persistent bottom rail navigation.
* **Top Toolbar Clusters:**
  * **Primary & Frame Cluster (Left):** Project Title, Popover, Device Frame Switcher, and Primary Verb (`Insert`, `Reset`/`Preview`, or `Play`/`Stop`).
  * **View & Canvas (Center):** Canvas Zoom (`Zoom Out`, `Zoom In`, `Fit`) and Alignment Rulers toggle.
  * **Intelligence & System (Right):** Theme Switcher (`Monochrome` / `Theme`), `Golem` AI Proposal Dock, History Timeline, Ops Tracker, Sync Indicator, and `Publish`.
* **Side Panels (The Devtools):** Dual collapsible side panels (`Layers` / `Inspector`) that flank the central canvas. These panels represent the structural Doorway 2, giving the user exact control over the IR.
* **Canvas:** An infinite grid where the actual document (`UI = f(theme, document)`) is rendered and manipulated (Doorway 1).

---

## Design Operations (Addy Osmani Mandate)

All UI implementations must follow professional design system methodologies:
1. **Token Studio & Figma Variables:** All design tokens (Colors, Typography, Spacing, Radii, Motion) must be structured such that they map 1:1 with a Figma Variables JSON export. The codebase consumes these as strict, immutable TypeScript constants.
2. **Storybook Integration:** Every component must be built in isolation and verifiable in Storybook before integration. Components must be stateless ("dumb") and only dispatch intents.
3. **No Magic Values:** A hex literal or a px literal in a component file is a critical defect.

## Type-Safe UI (Matt Pocock Mandate)

1. **Strict Discriminated Unions:** Component props must use discriminated unions to eliminate impossible states (e.g. a button cannot be both `loading` and `disabled: false` if loading implies disabled).
2. **Exhaustive Pattern Matching:** Theme resolution must use exhaustive switches. If a new token is added, TypeScript MUST fail to compile if it's not handled everywhere.
3. **Immutability:** Use `readonly` arrays and properties everywhere in the component API. 

---

## Token Scales (The Seam)

Closed sets. A new token is a decision, not a convenience. Values are exact; nothing is a range, a ratio, or a placeholder.

### Color — Neutral Base + One Accent
Colors are defined for both dark-first and light themes.

| token | dark value | light value | why |
|---|---|---|---|
| `color:bg` | 0x0E0E10 | 0xFFFFFF | canvas background |
| `color:surface` | 0x17171C | 0xF7F7F8 | panels, docks, sidebars |
| `color:surface-2` | 0x1F1F26 | 0xE5E5E8 | raised controls |
| `color:border` | 0x2C2C35 | 0xD4D4D9 | hairlines, dividers |
| `color:border-strong` | 0x3A3A45 | 0xC2C2CC | focus rings, drag rails |
| `color:text` | 0xEDEDF0 | 0x111118 | primary text |
| `color:text-dim` | 0x9A9AA6 | 0x575766 | secondary text |
| `color:text-faint` | 0x63636E | 0x8E8E99 | tertiary, placeholders |
| `color:accent` | 0x5C7CFF | 0x5C7CFF | one accent; primary actions |
| `color:accent-hover` | 0x7192FF | 0x4665E0 | hover on accent |
| `color:accent-pressed` | 0x4665E0 | 0x2C4299 | pressed on accent |
| `color:danger` | 0xFF5C5C | 0xE53935 | destructive only |

### Type — Strict Integer PX
Weights: 400 default, 500 labels, 600 titles.
| token | px | line-height |
|---|---|---|
| `type:display` | 28 | 34 |
| `type:title` | 20 | 26 |
| `type:heading` | 15 | 20 |
| `type:body` | 13 | 18 |
| `type:label` | 12 | 16 |
| `type:caption` | 11 | 14 |

### Spacing — Strict 8-Point Based Grid (Extended)
`2, 4, 8, 12, 16, 24, 32, 48, 64`

### Radius
| token | px | application |
|---|---|---|
| `radius:control` | 2 | Inputs, small tags |
| `radius:card` | 4 | standard components |
| `radius:panel` | 6 | modal interior, floating docks |
| `radius:dialog` | 8 | large overlays |
| `radius:pill` | 999 | primary action buttons, chips |

### Motion — Precise ms Durations
The document's expression set is closed at 0..=3 (linear, ease, ease-out, ease-in).
| token | ms |
|---|---|
| `motion:instant` | 0 |
| `motion:fast` | 90 |
| `motion:base` | 150 |
| `motion:slow` | 240 |
| `motion:deliberate`| 360 |

---

## Component Architecture

Components must be generic, reusable, and thoroughly typed. They form the building blocks for the three core systems. 

1. **Toolbar & Dock Elements:** Strictly structured with standard heights. Must support flexible alignment (Left/Center/Right clusters).
2. **Interactive Canvas Elements:** (e.g. Canvas Box, Text node, Playhead) strictly map to the document IR. 
3. **Inspector Controls:** Inputs, dropdowns, and toggles that immediately dispatch actions rather than holding local mutated state. 

### Interaction States 
States must be explicitly modeled in the shell's view state, never hidden in the DOM:
- **Canvas Box:** `idle | hover | selected | dragging`
- **Text:** `idle | selected | editing`
- **Button:** `idle | hover | pressed | disabled`

All styling for these states must be resolved purely through the design tokens.
