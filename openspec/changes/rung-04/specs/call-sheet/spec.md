# Spec: Production Call Sheet Patient

## 1. Who is the user and what job becomes easier?
A film/TV producer or script supervisor needs to instantly generate a Call Sheet or Asset Tracker. Instead of battling a blank page or generic PDF, the Golem immediately provides a fully typed, interactive document with history and sync built-in.

## 2. What canonical state changes, and what remains a projection?
The generative template outputs canonical Log Events (i64 fields and `content:` text paths) representing a multi-section call sheet with schedules, departments, and cast lists. The UI (React/Flutter) is a projection.

## 3. Boundary and Approval
Input: A user's prompt (e.g. "Create a call sheet").
Output: The `call-sheet` template rendered into the AST.
Approval: The grammar refuses invalid nodes. The user reviews the output visually.

## 4. Refusals
Unknown components or out-of-bounds text (>256 chars) are refused by name. 

## 5. Idempotent and Replayable
The template build uses a fixed clock; identical generation calls produce byte-identical logs.

## 6. NOT PROVEN
- That real production teams will prefer this over legacy tools.
- Real-time collaborative conflict resolution under heavy edits on the generated call sheet.

## 7. Gate
- The template builds deterministically.
- `apps/launch/` successfully imports it via Golem.
