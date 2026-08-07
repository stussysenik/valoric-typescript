# PRODUCT — locked 2026-08-02

Locked means: this is the shipped surface. Anything not on this page is a later change
and gets refused by name, not deferred by silence. `DOCS/VISION.md` is the horizon; this
is what a person can actually do.

## The product, in one line

**One typed document. Three verbs. One append-only log. A model that proposes and a grammar that refuses.**

This is not three apps stitched together. It is a professional document runtime:
point, wire, describe motion, and accept or refuse model proposals, all against the
same log. The product is the shared structure; the panels are just the faces.

## Locked v1 — what a person can do

A person opens a document, and:

1. **Points.** Drag, resize, edit a property on a canvas. Every gesture is one
   reversible op. Control: the canvas. Response: the shape moves. Latency: same frame.
2. **Describes.** Types a sentence into the golem field. The model proposes ops; the
   grammar accepts or **refuses by name on screen**. Control: the field. Response: the
   document grows a section, or the strip prints the refusal and the reason. Latency:
   first token under 1s.
3. **Rewinds.** Undo any distance, branch by editing from a rewound head, and see the
   session's own timing — how long each gesture took, what was proposed, what was
   refused. Control: ⌘Z and the history panel. Response: the canvas re-renders from the
   folded state. Latency: same frame.

Those three share one append-only log. That sharing is the product; the verbs are the
surface.

## What the OpenSpec chain does

The OpenSpec changes are the implementation path for this product, not an optional
appendix to it. Each release adds one more way to read or write the same document
without inventing a second source of truth.

## Locked out of v1 — refused by name

Keyframes and easing authoring. Multiplayer cursors. Any server-owned document. Export
to another tool's format. Plugins. Accounts and billing. A second document schema. Motion
timeline scrubbing. Each is a real thing and none of them is what makes the demo land.

## What makes the demo land

A stranger watching must see, in order: **the page grows** from a sentence, **a bad
proposal is refused by name**, **one value is edited live**, **the URL serves what was
built**. Three of those four are gate-green in the Haxe tree today. The fourth — the
live model hop from a browser — is the single open thing, and the key is present.

The demo must also pass the responsive contract: the same document remains readable
and operable at phone, tablet, and desktop widths. Responsiveness is supplied by the
IR's typed layout constraints and verified in the generated output; it is not a manual
CSS rescue after generation. A layout that silently clips or overflows has not landed.

## The honest bound

This repo now contains the Rust/WASM event core, the TypeScript workbench shell, local
project persistence, the generative side panel, publishing, and a typed local resource
adapter. The browser demo is real and gate-tested, but the live model provider,
responsive IR constraint vocabulary, and user face review remain explicit work rather
than claims hidden behind prose.
