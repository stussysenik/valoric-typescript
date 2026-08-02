# Tasks: emit-flutter

One commit per task. One `tasks/session.log` line per commit.

Release: **v0.6.0**, target 2027-01-31 (`DOCS/ROADMAP.md`). This is the release that is
allowed to say no.

## 1. The emitter

- [x] 1.1 `ts/adapters/flutter/emit.ts` — paths → widgets, fields → widget properties,
       expression trees evaluated at emit time. `Stack` + `Positioned` first; reach for
       `Row`/`Column` only when the document genuinely expresses flow.
- [x] 1.2 **Gate:** two emits and a third after a fold from genesis are byte-identical;
       the output contains no log, no fold, and no evaluator.

## 2. Two targets, one document

- [x] 2.1 Emit the same unchanged document to both targets.
- [x] 2.2 **Gate:** both applications render the same positions, wired values, and
       motion endpoints, asserted mechanically on each target's own output.

## 3. The grep gate — the release's real test

- [x] 3.1 Add `flutter`, `widget`, and `jsx` to the needles `emit-react` §4 wrote.
- [x] 3.2 **Gate:** `core/` contains none of the four needles in any casing; the two
       adapters share no abstraction carrying either target's vocabulary; the test lives
       outside the directories it greps.

## 4. The honest list

- [x] 4.1 Every construct that could not be expressed faithfully in both targets gets a
       dated `DOCS/DECISIONS.md` entry with its reason. **An empty list is a smell, not a
       success** — it usually means the second target was not pushed hard enough.
- [x] 4.2 **Gate:** no target-specific branch exists in the core, and every known
       divergence is reachable from a decision entry.

## 5. The toolchain is optional

- [x] 5.1 `verify.sh` emits always; builds when Flutter is present; prints
       `flutter build NOT PROVEN — toolchain absent` when it is not.
- [x] 5.2 **Gate:** the run is honest on a machine with no Flutter installed.

## 6. The verdict

- [x] 6.1 Write the finding to `DOCS/DECISIONS.md`, dated: **is the middle an IR, or was
       it React-shaped?** Either answer closes this release. Only silence fails it.
- [x] 6.2 **Gate:** the PROVED line prints when Flutter emit succeeds.

## Parked (user sittings)

- `DEVICE` — a Flutter toolchain on the user's machine, if the build leg is to be proved
  rather than printed as NOT PROVEN.
- `DECIDE` — layout primitive mapping: `Stack` + `Positioned` first (confidence 0.8).
- `REVIEW` — the Flutter app's face beside the React app's. Held to `CLAUDE.md` §9 the
  same way.
