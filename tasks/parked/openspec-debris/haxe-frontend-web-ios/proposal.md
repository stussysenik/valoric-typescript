# Proposal: haxe-frontend-web-ios — Universal Haxe GUI Workbench (Web App & iOS Host)

> **Status:** proposed 2026-08-10.
> **Named by:** `DOCS/VISION-LOCK.md` (Haxe owns the GUI and workbench; Web + Native iOS hosts), `DOCS/DECISIONS.md` T13 & T14.
> **Depends on:** `~/Desktop/valoric/ui/Main.hx`, `~/Desktop/valoric/ui/Shell.hx`, `~/Desktop/valoric/mac/Host.m`.

## Strongest objection

The Haxe GUI workbench historically ran primarily on macOS via `mac/Host.m`. Running on Web browsers and iOS devices requires separate Web (JS/WASM) compilation artifacts and a mobile-friendly `UIKit`/`WKWebView` host wrapper. Without an explicit iOS host target and Web artifact pipeline, the Haxe GUI remains tied to macOS desktop windows, violating the cross-platform vision (`DOCS/VISION-LOCK.md` §20-36).

## Why now

The user has explicitly requested the Haxe GUI frontend running seamlessly on both Web App and iOS host environments (`/goal give me the fully working haxe frontend on the web app and ios...`).

This change provides:
1. Canonical Haxe JS build pipeline (`bin/canvas.js`) serving the full workbench on Web.
2. Native iOS host wrapper (`ios/HostViewController.m`) utilizing `UIKit` and `WKWebView` with touch gestures and safe area layout support.
3. Dual verification gates for Web (`ui/serve.sh`) and iOS (`ios/verify_ios.sh`).

## What this refuses

- **No second GUI implementation.** Haxe remains the single source of truth for the GUI workbench across Web and iOS (`refuse_dual_gui`).
- **No missing touch support.** Touch events (touchstart, touchmove, touchend) must map to document gestures seamlessly (`refuse_touch_incompatibility`).
- **No fixed-viewport truncation.** Mobile iOS viewports must adjust dynamically to safe area insets and device bounds (`refuse_viewport_overflow`).

## Evidence today

- **FACT:** `~/Desktop/valoric/ui/serve.sh` builds `bin/canvas.js` from `ui.Main`.
- **FACT:** `~/Desktop/valoric/ios/HostViewController.m` wraps `WKWebView` for iOS UIKit environment.
- **GATE:** `bash verify_haxe_slice.sh` passes Web and Haxe host verification.
