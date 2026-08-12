# Specification: Haxe Web & iOS Host Contract (haxe-frontend-web-ios)

## 1. Web App Build Seam

- **Compilation Target:** The Haxe GUI MUST compile to JavaScript (`bin/canvas.js`) using `haxe --main ui.Main --js bin/canvas.js`.
- **Resource Embedding:** Design tokens (`tokens.json`), corpus documents (`counter.json`, `clock.json`, `menu.json`), and creations index MUST be bundled as Haxe resources (`--resource`).
- **Touch Gesture Handling:** The Haxe canvas event dispatcher MUST handle both MouseEvents (`mousedown`, `mousemove`, `mouseup`) and TouchEvents (`touchstart`, `touchmove`, `touchend`) to ensure touch interaction parity on mobile web.

## 2. iOS Native Host Seam

- **UIKit Integration:** The iOS host MUST define `HostViewController` extending `UIViewController` and wrapping a full-bleed `WKWebView`.
- **Safe Area Insets:** The `WKWebView` bounds MUST respect iOS safe area insets (notches, home indicators) using auto-resizing masks and viewport meta tags (`viewport-fit=cover`).
- **Offline Bundle Access:** The native host MUST load `ui/index.html` locally from the Xcode application bundle (`[NSBundle mainBundle] resourceURL`) without requiring external network access.
- **Command Bridge:** The iOS host MUST evaluate `window.vlr.menu()` via `evaluateJavaScript` to build native menu bars and command palette items.
