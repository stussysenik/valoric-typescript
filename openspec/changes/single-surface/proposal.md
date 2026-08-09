# Proposal: single-surface — one GUI, three hosts, zero duplication

## Verdict

The strongest objection to the current state is that the product has two GUIs and neither is the product. The Haxe workbench (`~/Desktop/valoric/ui/Shell.hx`, 4199 lines) is the canonical GUI direction (VISION-LOCK, user-promoted 2026-08-09) but has never been reviewed on the web or iOS. The TypeScript workspace (`ts/workspace/shell.ts`, 3990 lines) is a competing surface that duplicates the same page system, panels, device frames, and canvas — a second GUI the lock explicitly forbids. Neither surface has passed a real-browser responsive gate. The product is the document runtime, not either panel; but right now there is no product, only two unfinished panels.

## The claim

**There is one GUI implementation. It runs on three hosts — macOS native, iOS native, and web — and every host loads the same compiled `bin/canvas.js`. No host carries GUI logic beyond loading the face and relaying native events.** If a host draws its own inspector, toolbar, or page system, the claim is false and the host is not built.

This enforces VISION-LOCK §"Haxe owns the GUI and workbench" mechanically: the Haxe surface is compiled to `canvas.js` once, and the macOS `Host.m`, iOS `HostViewController.m`, and web `index.html` are thin loading shells. The TypeScript `ts/workspace/shell.ts` is retired as a GUI surface and reduced to adapter glue (or deleted).

## Why now

- The Haxe surface is complete and self-consistent: `Shell.hx` implements page switching (Design/Logic/Motion), panels (Layers/Inspector/Palette), device frames (desktop/tablet/phone), tools (Select/Rect/Ellipse/Text/Frame/Pen), guides, rulers, undo, the golem bid state, and the publish stack — all reading one document from the kernel. It compiles to `bin/canvas.js` and runs on macOS today (`mac/run.sh` builds and launches `bin/Valoric.app`).
- The iOS host exists (`ios/HostViewController.m`) but is NOT PROVEN — no simulator gate has ever executed.
- The TypeScript surface duplicates all of it (`shell.ts` 3990 lines, `shell.css` 2324 lines, `edit-inspector.ts`) but adds no capability the Haxe surface lacks. It is the very "second workbench implementation" the lock refuses.
- The document model, kernel, and event log are shared and proven (Rust `core/`, deterministic fold, replay). The GUI is the only layer with two implementations. Closing this gap removes the duplication and surfaces the real product for user judgment.

## Scope

This change has four ordered slices:

1. **Surface audit** — mechanical comparison of what the Haxe surface already does versus the TypeScript surface, so the retirement list is evidence, not taste. Produces a line-counted map: "Haxe has it / TS has it / neither has it / both have it (duplicate)."
2. **Web host** — `bin/canvas.js` served via `ui/serve.sh` at :8011, responsive gates at 320/768/1440 with live event/op counts, and a real-browser review packet. The face is the user's verdict.
3. **iOS host** — the existing `HostViewController.m` built for simulator and proven with the same fixture the macOS host runs, plus the same responsive gate on a mobile viewport.
4. **TypeScript GUI retirement** — the `ts/workspace/shell.ts` surface is removed or reduced to a thin host loader. No GUI logic survives in TypeScript.

Out of scope: new features in the Haxe surface (golem palette, Cmd+K registry, text-in-document rendering), relay sync, pricing, desktop E2E (Tauri). Those are their own changes; this one only consolidates.

## Refusals (stable names)

- `refuse_dual_gui` — a second GUI implementation exists or a host draws its own chrome.
- `refuse_host_logic` — a host (mac/iOS/web) carries inspector, toolbar, or page-switching logic instead of loading `canvas.js`.
- `refuse_unreviewed_face` — the web or iOS surface is claimed working without a real-browser evidence packet at three widths.
- `refuse_ts_gui_survival` — after slice 4, any file under `ts/workspace/` draws a panel, toolbar, or page the Haxe surface already owns.

## Dependencies

- `~/Desktop/valoric/ui/Shell.hx` (read): the canonical surface — page system, panels, tools, chrome.
- `~/Desktop/valoric/ui/Main.hx` (read): document open/empty, JS main.
- `~/Desktop/valoric/ui/index.html` (modify): the web face; may need viewport meta + responsive hooks.
- `~/Desktop/valoric/ds/valoric.css` (read/may modify): design tokens as CSS variables.
- `~/Desktop/valoric/mac/run.sh`, `mac/Host.m` (read): proven macOS host.
- `~/Desktop/valoric/ios/HostViewController.m` (read): unproven iOS host.
- `ts/workspace/shell.ts`, `ts/workspace/shell.css`, `ts/workspace/edit-inspector.ts` (delete or reduce): the retiring surface.
- `core/` (read): the shared Rust kernel; this change adds no kernel behavior.

## Open decisions (the user's one-way doors)

- **The Tauri desktop shell.** It currently hosts the TypeScript workspace. After retirement, Tauri either loads `canvas.js` (like the macOS host) or the desktop story is the macOS `.app` only. Recommendation: desktop = macOS `.app` (already proven); Tauri is deprecated as a GUI host.
- **What "thin host" means for TypeScript.** The cleanest option is full deletion of `ts/workspace/shell.ts` + `shell.css` + `edit-inspector.ts`, with any surviving adapter glue living in `ts/adapters/`. The user confirms.

## NOT PROVEN

- Web responsive gates at 320/768/1440 — `ui/serve.sh` serves the face, but no responsive measurement has been captured. Slice 2 proves it.
- iOS host — `HostViewController.m` exists; no simulator gate has executed. Slice 3 proves it.
- Visual verdict on any surface — Face Law §9: the user judges. No agent-certified "looks good."
- TypeScript GUI retirement safety — the audit (slice 1) proves nothing load-bearing lives in the TS surface that the Haxe surface lacks; until then, deletion is a user-gated act.
