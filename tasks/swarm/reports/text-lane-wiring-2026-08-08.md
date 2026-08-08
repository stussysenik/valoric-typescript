# Text lane verification + wiring (spot session, 2026-08-08 03:4x)

**The claim:** the text-in-document lane is green on the current tree, its one
unwired gate is now wired into `verify.sh`, and the path-carried content change
breaks no frozen contract (venue-16 freeze + full core suite re-run on the
text-grammar tree).

## Verified green (all six lane gates, independently re-run)

| Gate | Command | Result |
|---|---|---|
| 1.1 core grammar refusals | `cargo test -p valoric-core --test text_grammar` | 1/1 ok |
| 2.1 importer boundary | `node --test ts/adapters/markup/test-text-import.ts` | in 8/8 |
| 3.1 emitter render | `node --test ts/test-text-emit.ts` | in 8/8 |
| 4.1 undo of a text edit | `node --test ts/test-text-undo.ts` | in 8/8 |
| 5.1 two-device LWW | `cargo test -p valoric-core --test text_merge` | 1/1 ok |
| 6.1 depth gate | `bash templates/leg.sh` | PROVED, exit 0 |

The TS union measured 8/8 (import 3 + emit 3 + undo 1 + the live writer's new
hostile-escape test). A mid-session red at 03:34 (flutter `decodeURIComponent`
throwing `URI malformed` on `%ED%A0%80` — the writer's own sweep-13 FINDING 2
test) flipped green 8/8 at 03:36 after their fix to `ts/adapters/flutter/emit.ts`;
independently confirmed.

## Freeze safety on the text-grammar tree

- `cargo test -p valoric-core` (all binaries): 48/48 green, including
  text_grammar + text_merge — these already run under `verify.sh`'s cumulative
  cargo leg, no cargo wiring needed.
- Venue legs 13/14/15/16 all re-run PROVED on the current tree. The path-carried
  `content:` vocabulary is additive; the freeze's replay determinism holds.

## The wiring (the lane's only unwired gate)

`verify.sh` gained one house-style leg (line 336):

```
if run 'TypeScript test (text: path-carried content)' node --experimental-strip-types --test ts/adapters/markup/test-text-import.ts ts/test-text-emit.ts ts/test-text-undo.ts; then
```

with a PROVED line claiming exactly what the three files prove (import boundary
+ pre-core size refusal, decoded render in react/flutter, hostile escapes
omitted not rendered, remove+add undo restoring the prior text) and the stale
"Text-in-document ... stay NOT PROVEN" comment in the templates block corrected.
`bash -n` OK; the leg is unique (`grep -c test-text-import = 1`); oxlint 0 on the
lane's TS files; tsc --noEmit 0.

## Sweep-14 class battery (read-only, all cold paths)

- `catch (err: any)` — zero tree-wide outside tests (sweep-8 class closed).
- parseInt index parsing — `ts/layout/solver.ts:94` carries the canonical-digits
  round-trip guard (sweep-9 fix); `ts/canvas/render.ts:257` `nextBoxPath` is
  anchored by construction (`/^box-(\d+)$/`). No third site.
- Cold persist seams (rung-13/14/16) — no bare `store.write`/`saveDocument()`
  outside `await` (sweep-11/12 classes closed).
- Hostile URI escapes — the sweep-13 FINDING 2 class is closed by the writer's
  fix; `ts/relay.ts` encodes only (no decode throw path).

## Collision record

The 02:35 writer (PID 33019, per the night refusals) was live the entire
session: four commits landed 03:28-03:3x (`961fd45` venues 13-16 + templates,
`807a234` golem routing, `1036c54` PM-03 templates reconciliation — hero-01 and
the duplicate spec dir removed, `3dc4e73` text spec files) and the writer
continued mid-sweep through server/core/workspace/text/rung-13/15 at sub-minute
mtime granularity through 03:40. Per T38 §1.3 (three-writer lesson) every live
byte was yielded; the only product byte this session is the verify.sh leg above.
The verify.sh leg is in the zone's new if/PROVED idiom and sits 150 lines from
the writer's frame-gate wiring — no overlap, no duplicate.

## NOT PROVEN / next actions

- The text T-number in `DOCS/DECISIONS.md` — promotion is the user's act; the
  lane's spec is live at `openspec/changes/text/specs/text/spec.md`.
- Cumulative `./verify.sh` re-measure on a settled tree — NOT RUN (tree live);
  the register's next[0] once the writer settles.
- Visual verdicts on any text render (Face Law), per-device relay surface.
