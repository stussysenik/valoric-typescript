# Proposal: launch-demo

> Status: proposed 2026-08-09.
> Owner: lane 02, public launch surface.
> Depends on: `launch-loop`, `templates`, `model-contract`, and `design-system`.

## Strongest objection

The demo may optimize for a launch screenshot instead of proving that a new frontend
developer can complete useful work. The gate therefore measures a clean visitor journey,
not visual novelty or generated output volume.

## Why

The typed journey exists, but a Product Hunt visitor needs a short, understandable,
shareable proof rather than a repository tour. The demo must show why a frontend person
would return: one brief or import becomes a live, editable, inspectable, publishable
artifact without a design-to-code handoff.

## Artifact

`apps/launch-demo/` is a single public-facing route with one canonical fixture and one
optional prompt path. It presents the journey in five readable beats: describe/import,
edit the live result, inspect the representation, choose output, publish/reopen.

## What it refuses

- No account system, hosted project database, social feed, or team collaboration in v1.
- No fake live-model claim when the tape or fixture is being used.
- No hidden auto-accept, auto-publish, or external side effect.
- No second document state in the demo.
- No launch claim until the user reviews the served face.

## Gate that matters

One anonymous visitor can complete the five-beat path from a clean load. The same
canonical head produces the preview and deterministic artifact. A refusal is visible,
named, and byte-neutral. The packet reports what was mechanically proven and what the
user must judge.

## NOT PROVEN

- Public hosting uptime or Product Hunt conversion.
- Visual approval, copy quality, and perceived delight.
- Live provider quality and real billing economics.
