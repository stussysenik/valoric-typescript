# Proposal: mvp — the locked horizon, built

> Locked by the user 2026-08-07 (VISION.md §11). Three things have to be true at once
> in one served page: hot reload, the generative side panel, projects. None is a
> bridge or a sync — they are the same log, one face, three verbs.

## Why

The chain (v0.1.0–v1.0.0) has built every *mechanism*: the log, the DAG, expression
trees, two emit targets, the grammar gate, the durable store, the Resolve-style shell.
What does not exist yet is the *product the user can hold*: a served page where an
edit in any verb is visible in all of them immediately, where a model proposes from a
panel a person is sitting next to, and where more than one document can exist on the
disk. The MVP is §1 of the vision demonstrated instead of described.

## What Changes

- **Hot reload as a law of the face.** Every settled edit — gesture commit,
  proposal accept, playhead drag end, playback stop, project switch, reset — folds
  and re-renders the device frame in the same breath and persists the log. A live
  status readout (event count, op count) in the toolbar makes "hot" visible, so a
  mutation path that forgets to render fails the eye before it fails a gate.
- **The generative side panel (Aspect).** A persistent right dock on every page,
  toggled by a labeled toolbar control. A prompt in, a typed proposal out: the model's
  op is validated by the identical grammar gate a human's edit faces, a refusal is
  shown by name and the document is byte-neutral, and Accept writes the op through the
  log with `w: "golem"` and commits it to the DAG — so undo crosses the model boundary
  exactly as it crosses the import boundary.
- **Projects.** One project is one document on disk. A project list (create, open,
  rename, delete) persisted in the browser store; each project's log lives under its
  own key; switching persists the current log and replays the chosen one; reopen is
  byte-identical. The toolbar's creation name becomes the project name.

## What it refuses

- No sync, no relay, no export step — projects are local documents, and the merge law
  (v1.0.0) already exists for when the relay arrives.
- No second model backend — the golem seam stays (frozen tape offline, Cerebras/Groq
  when a key is present).
- No hot reload of the *emitted* app bundle — the device frame *is* the running app;
  emitting is a publish verb, not the preview.

## Open questions

1. Where the project list lives (localStorage only, vs Tauri app-data dir) — web
   localStorage for the MVP; the Tauri seam already exists for the desktop leg.
   Confidence: 0.9.
2. Whether the Aspect dock is one shared panel or a per-page panel — shared, like the
   timeline's dock on Motion. Confidence: 0.85.
3. What "delete project" does (hard delete vs archive) — hard delete with a confirm;
   the log is the user's own file. Confidence: 0.8.
