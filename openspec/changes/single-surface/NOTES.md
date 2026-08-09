# Notes: single-surface

Decisions made during the spec, recorded so they are re-read rather than
re-derived.

## The Haxe surface is the reference implementation

`~/Desktop/valoric/ui/Shell.hx` (4199 lines) is a complete page model —
Design/Logic/Motion, panels, tools, device frames, golem, publish. It compiles
to `bin/canvas.js` and runs on macOS via `mac/Host.m`. The macOS host is the
reference: a thin WKWebView shell with zero GUI logic. The iOS and web hosts
replicate this exact pattern. No new GUI capability is built in this change —
only surfaced on all three hosts and proved.

## The TypeScript surface is retired as GUI, not as a layer

`ts/workspace/shell.ts` (3990 lines) is the second GUI implementation the vision
lock forbids. It is retired. The TypeScript *adapters* (`ts/adapters/react`,
`ts/adapters/flutter`, `ts/adapters/markup`, `ts/adapters/registry.ts`) are
unaffected — they are projection emitters, not GUI, and the lock names them the
replaceable output layer. TypeScript remains the adapter/web seam language; it
just stops drawing panels.

## Device frames are the responsive mechanism

The surface does not use CSS media queries for responsiveness. The device frame
is a workspace-wide value (`"desktop" | "tablet" | "phone"`) that re-frames and
re-renders the artboard at fixed preset dimensions. "Responsive" in this change
means the device preset cycle works at 320/768/1440 viewport widths without page
errors or clipped geometry. This matches the Haxe surface's existing model and
is a weaker claim than fluid responsive layout — a follow-on delta if the user
wants it.

## Tauri is deprecated as a GUI host

The Tauri desktop shell currently hosts the TypeScript workspace. After
retirement, desktop = the macOS `.app` (already proven). Tauri is either
repurposed to load `canvas.js` (like the macOS host) or deprecated. This is a
user-gated one-way door.

## The iOS host exists but is unproven

`ios/HostViewController.m` loads `ui/index.html` from the bundle. It has never
been built or gated. Slice 3 builds it and runs it in simulator. Physical
device testing stays NOT PROVEN.

## Audit before deletion

The TypeScript surface is not deleted until slice 1 (audit) proves the Haxe
surface covers every load-bearing capability. Anything found missing is ported
to Haxe *first*, then deleted. Evidence, not taste.
