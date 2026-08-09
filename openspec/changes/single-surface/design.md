# Design: single-surface — one GUI, three hosts

## The wedge

The product has one GUI implementation (Haxe `ui/Shell.hx`) and three hosts that load it. This is already the case on macOS: `mac/Host.m` is a thin WKWebView wrapper that loads `ui/index.html` → `bin/canvas.js`, and the Haxe surface draws every panel, toolbar, and canvas. The native shell carries zero GUI logic — it owns a window, a web view, and a menu bar that reads the surface's command table across the JS boundary.

The design extends this exact pattern to web and iOS, and removes the competing TypeScript surface.

```
┌──────────────────────────────────────────────────────┐
│                  ONE GUI (Haxe)                       │
│   ui/Shell.hx  →  bin/canvas.js  →  ui/index.html    │
│   pages, panels, tools, canvas, chrome, golem         │
└──────────┬─────────────────┬─────────────────┬────────┘
           │                 │                 │
     ┌─────▼─────┐    ┌──────▼──────┐   ┌─────▼─────┐
     │ macOS host │    │  web host   │   │ iOS host  │
     │ mac/Host.m │    │ serve.sh/:8011  │ ios/HostVC │
     │ WKWebView  │    │ index.html  │   │ WKWebView  │
     └───────────┘    └─────────────┘   └───────────┘
           │                 │                 │
     ┌─────▼─────────────────▼─────────────────▼──────┐
     │          ONE DOCUMENT (Rust kernel, WASM)        │
     │          fold, events, grammar, merge             │
     └──────────────────────────────────────────────────┘
```

## The Haxe surface — what it already is

`ui/Shell.hx` (4199 lines) is a complete Resolve-style page model:

- **Three pages** (`PageKind.PDesign`, `PLogic`, `PMotion`) switched by a bottom rail. Each page has its own toolbar, left/right panel visibility, camera, and guides.
- **Panels** (Layers, Inspector, Palette) with per-page visibility and half-height state. `St.lopen`/`ropen`/`lhalf`/`rhalf` are per-page arrays.
- **Device frames** — `frame` is a workspace-wide value (`"desktop" | "tablet" | "phone"`), and `index.html` draws the matching bezel. Responsive behavior is the device preset, not a viewport media query — the surface renders at fixed device dimensions inside the frame.
- **Tools** — `ui/Tools.hx`: Select, Rectangle, Ellipse, Text, Frame, Pen. Keyboard shortcuts `v/r/o/t/f/p`. The active tool is `St.tool`.
- **Canvas picking** — the `Pick` typedef bundles camera, hit list, settle, and wire functions. The pointer resolves against scene coordinates; the graph and artboard share the same picking arithmetic.
- **Command table** — `Shell.chrome` is the single list of spoken words: every menu, toolbar button, and status act reads this list. The macOS host builds its menu bar from it across the JS boundary.
- **Document binding** — `Main.open()` parses the ledger's bytes through the kernel's own gates (`Parse.parseApp`); `Main.head()` serializes back. The kernel is imported from `kernel.ir.*` and `kernel.eval.*` — the Haxe surface runs the *same* kernel the Rust `core/` compiles to WASM. No second document model.
- **Golem** — `Bid` (BNone/BWait/BHold) tracks proposal state beside the runtime, not inside it. A proposal that is not accepted has not moved the ledger.
- **Publish** — `St.stack` names the emitter registry name; Publish renders the current document through the named stack.

This surface is the product's face. The design does not rebuild it — it surfaces it on all three hosts and proves each host loads it correctly.

## The hosts — thin shells, no logic

### macOS (PROVEN)

`mac/Host.m` + `mac/run.sh`: builds `bin/Valoric.app`, copies `ui/index.html`, `ds/valoric.css`, `bin/canvas.js` into Resources, compiles a WKWebView host that loads the face with bundle-only read access. The menu bar is built from `Shell.chrome`. `mac/verify_mac.sh` gates the build: clean-bundle assembly, menu bar is the command table, app launches and stays up. **This host is the reference implementation.** The other two hosts copy its pattern.

### Web (NOT PROVEN)

`ui/serve.sh` already builds `bin/canvas.js` and serves on :8011. The face loads `ds/valoric.css` and draws the full workbench. What is missing:

1. **Responsive gate.** The device-frame model means "responsive" is the device preset cycling through desktop/tablet/phone — the surface must re-frame and re-render at each preset with no page errors and correct geometry. The gate measures event/op counts per preset.
2. **Real-browser evidence.** Chrome CDP capture at 320/768/1440 viewport widths, console-error sweep, deterministic re-serve (byte-identical `canvas.js` across rebuilds). This is a review packet for the user, not a visual verdict.
3. **Viewport meta.** `ui/index.html` may need `<meta name="viewport">` so the web frame maps to mobile widths correctly.

The host is `ui/serve.sh` + `python3 -m http.server`. No native shell, no menu bar — the surface's own chrome is the web page.

### iOS (NOT PROVEN)

`ios/HostViewController.m` is a WKWebView wrapper that loads `ui/index.html` from the bundle. It exists but has never been built or gated. What is needed:

1. **Build pipeline.** An Xcode project or `xcodebuild` scheme that compiles the host, embeds `ui/index.html` + `bin/canvas.js` + `ds/valoric.css` as resources, and produces an app bundle.
2. **Simulator gate.** Boot a simulator, install, launch, confirm the face loads and the command table evaluates (the host already calls `window.vlr.menu()` on `didFinishNavigation`).
3. **Responsive on mobile viewport.** The device frame inside a phone-width WKWebView — same preset-cycle gate as the web host, measured on the simulator.

The iOS host must carry the same zero-GUI-logic discipline as macOS: it owns a view controller and a web view. Every panel, every tool, every page switch is the Haxe surface inside the web view.

## TypeScript GUI retirement

The TypeScript surface (`ts/workspace/shell.ts` 3990 lines, `shell.css` 2324 lines, `edit-inspector.ts` 82 lines) duplicates the Haxe surface's page system, panels, device frames, and canvas. The vision lock forbids a second GUI implementation. Retirement is the claim.

The retirement is gated by the audit (slice 1): a mechanical line-counted comparison proving that every capability the TS surface has, the Haxe surface also has. Anything the TS surface has that the Haxe surface lacks is ported *to Haxe* before deletion. Anything duplicated is deleted.

After retirement:
- `ts/workspace/shell.ts` → deleted (GUI logic).
- `ts/workspace/shell.css` → deleted (the design system lives in `ds/valoric.css`).
- `ts/workspace/edit-inspector.ts` → deleted or ported to Haxe (if it has unique logic).
- `ts/workspace/` survives only for non-GUI glue (adapter seams, type re-exports, kernel bindings).

The TypeScript adapters (`ts/adapters/react`, `ts/adapters/flutter`, `ts/adapters/markup`, `ts/adapters/registry.ts`) are unaffected — they are projection emitters, not GUI, and the lock names them as the replaceable output layer.

## Verification

| Slice | Gate | Command |
|---|---|---|
| 1. Audit | comparison document committed, every TS capability mapped | `bash tasks/single-surface/audit-compare.sh` |
| 2. Web | responsive preset cycle + 3-width capture, zero page errors | `bash tasks/single-surface/verify-web.sh` |
| 3. iOS | simulator boot + launch + command-table eval | `bash tasks/single-surface/verify-ios.sh` |
| 4. Retirement | TS GUI files deleted, full `./verify.sh` still green | `bash -lc 'test ! -f ts/workspace/shell.ts && ./verify.sh'` |

Each gate prints its NOT PROVEN lines. Visual verdict on any surface is the user's act (Face Law §9).
