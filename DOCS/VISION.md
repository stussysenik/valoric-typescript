# VISION — the long horizon

Written 2026-08-02. This is the whole thing, stated so it can be falsified. `CLAUDE.md`
is the law that protects it; `DOCS/FACTORY.md` is how it gets built; this file is what
we are actually pointing at.

A vision that cannot be checked against a tree is a mood. Every claim below names the
structure that makes it true, and where nothing exists yet it says `NOT BUILT`.

---

## 1. The one sentence

**One typed document, edited three ways — by pointing at it, by wiring it, by
describing motion over it — where a model proposes and the type system disposes.**

The product is the document runtime, not any one panel. If the three verbs do not
share one log, there is no product, only three separate tools with a handoff in
between.

Figma is the pointing. Origami is the wiring. Framer is the motion. Today those are
three products with export steps between them, which is why nobody finishes anything:
the handoff *is* the work. They are three products because each one built its own
document. Build one document and they collapse into three verbs.

**The falsifiable form:** an edit made in any verb is the same event on the same log,
and the other two see it immediately. If a feature needs a bridge, a sync, or an export
to make that true, it is not built.

## 2. The composite — four layers, one direction

Everything is built once and composed. The layers only ever depend downward. A layer
that reaches up is the defect.

```
┌─────────────────────────────────────────────────────────┐
│ 4. SHELL     surface, canvas, inspectors, chrome         │  TypeScript
│              renders data, dispatches intents, no logic  │
├─────────────────────────────────────────────────────────┤
│ 3. ALGEBRA   fold, invert, coalesce, layout, motion,     │  Rust → WASM
│              grammar. Pure functions. No I/O, no UI.     │
├─────────────────────────────────────────────────────────┤
│ 2. DATA      the append-only log + the canonical format. │  bytes on disk
│              Values only. Zero behavior.                 │
├─────────────────────────────────────────────────────────┤
│ 1. EDGE      relay + cache. Never the source of truth.   │  Rust
└─────────────────────────────────────────────────────────┘
```

**Function is separated from data by construction, not by convention.** Layer 2 is
values with no methods. Layer 3 is functions with no state. Layer 4 holds no business
logic and can be deleted and rewritten without touching what the document *means*. This
is the property that makes the thing survive its own rewrites — and there will be
rewrites, because layer 4 is fashion and layers 2–3 are not.

**Business logic lives in 3 and only in 3.** If a rule about what the document permits
is expressible in the shell, the shell will eventually contradict the core. The test is
mechanical: could you run every product rule headless, with no browser? If not, a rule
has leaked upward.

### Responsive by construction

Responsiveness is part of the document's meaning, not a finishing pass in the shell.
The layout algebra owns the constraints that let a node reflow, resize, align, and
remain usable in phone, tablet, and desktop containers. The shell and emitters project
those constraints into CSS, React, Flutter, or another target; they do not maintain
parallel breakpoint rules. A fixed `x/y/w/h` is a valid leaf measurement, but a
professional output also needs a typed container relationship and size bounds.

The reference ergonomics are composable and utility-like, inspired by Tachyons: small
orthogonal layout terms that can be combined without inventing one-off page logic. The
reference is not a runtime dependency. The invariant is stronger than a utility
library: the same responsive constraints must replay from the document and produce
the same target-independent intent. No supported output may silently overflow or clip;
unsupported constraints become named refusals.

## 3. Lisp-out — the document is data, all the way down

The instinct is right and it is not a language choice. **Homoiconicity is a property of
the format, not of the runtime.** Get it and you can "lisp-out" anything:

- An **event** is data.
- An **op** is data — an inverted op is the same data with two fields swapped.
- A **layout rule** is data — a pure expression tree over the document, stored *in* the
  document.
- A **motion curve** is data — the same expression tree with the clock cell as an input.
- A **model proposal** is data — an ordinary op tagged `w: "golem"`, subject to the
  identical grammar gate a human's edit faces.

Once those are the same kind of thing, macros, generation, transformation, diffing, and
replay are all one mechanism: **a pure function from document to document**. That is the
real "solved Figma + Origami + Framer with generative" claim — not three integrations,
one algebra. `BUILT 2026-08-02 (expr)`: expression trees are document data — `Lit|Ref|
Call|Clock` nodes at `expr/` paths, evaluated as a pure second pass beside fold, with
the v0.1.0 format still parsing byte-identically. Layout rules and motion curves are
later refinements of the same tree; they must not require a format break.

## 4. Scalable to any codebase

The long-horizon bet: if the document is a generic typed graph with a canonical byte
format, then **any codebase is a projection into it** through an adapter that emits
events. A React tree, a design-token file, a Figma file, a database schema — each is an
importer writing ops with `w: "import"` through the exact same path a human's drag
takes. Nothing downstream knows the difference, so undo, diff, branch, replay, and
analysis work on imported material for free.

This is why uniform writer discipline is a law and not a nicety. `BUILT 2026-08-02
(emit-react, emit-flutter)`: two adapters exist and both write ops with `w: "import"`
through the same path a human's drag takes — a React tree and a Flutter tree, neither
of which the core knows by name. The first importer proved the claim; a second target
proved the middle is an IR and not a React wrapper. Any codebase is the next projection.

## 5. Time is a first-class read

Every event carries an injected wall-clock `t` that the fold never reads (T5). So the
log answers, as a pure query: how long that gesture took, how many events became one op,
where the session stalled, what the model proposed and what got rejected. Redux DevTools
proved people will change how they work if you show them their own history honestly.
Here it is not a debug panel bolted on — it is a read of the same structure that already
holds the document, which is why it can never drift from reality.

Long-horizon: this is also the training corpus. Accepted and rejected proposals, with
timing and context, recorded in a canonical format from day one. `PARTIALLY BUILT
2026-08-02 (golem)`: the model proposes ordinary ops tagged `w: "golem"` through the
identical grammar gate a human's edit faces; a refusal is byte-neutral and the
rejection rate is printed. What remains is the read: a panel that turns that recorded
history back into insight.

## 6. Local-first, and what that buys

The document is on the user's disk. The server relays and caches. Offline is the default
path. Concurrency converges by op commutativity, proved as a property test, not by a
central authority. Consequences worth stating plainly: no outage can lose work, no
migration can strand a user, and the paid tier is the log *replicated* — which makes
day-one charging an architecture property instead of a milestone.

## 7. On adding languages — what the temptation actually is

Recorded here because it recurs, so it is re-read rather than re-argued (T1, T7).

- **Lua for layout or embedded scripting.** Real virtue: tiny, fast, embeddable. Fatal
  here: Lua holds state the log cannot see, so a document with a script in it is no
  longer replayable, and replay is the foundation everything else stands on. The need
  behind the temptation — user-authored logic inside a document — is answered by §3: a
  pure expression tree that *is* document data. Homoiconic beats embedded.
- **Ruby for generation or tooling.** Real virtue: pleasant to write. Fatal here: a
  second definition of the document in a second ecosystem, maintained by nobody.
- **Gleam/BEAM for fault tolerance.** A supervisor restarts a *process*; it does not
  restore a *document*. The log restores the document. Buy tolerance with durability.
- **A bespoke language.** The grammar this needs is a typed document algebra, which is a
  library. A language spends the only scarce resource — velocity (T4) — on a layer
  nobody is asking to buy.

The set stays TypeScript + Rust. This is not conservatism; it is the same argument as
§2 — one definition of the document, or it drifts.

## 8. The two trees learn from each other

`~/Desktop/valoric` (Haxe) is the kernel authority and stays read-only from here (T2).
Its openspec is decades of research already distilled: the version-DAG-not-a-stack law,
the 12ms coalescing rule, injected-time-never-read, gates that print what they did not
prove. Those crossed over as **text**, and were re-proved here by this tree's own gates.

The traffic runs both ways: what this tree learns about the algebra should be written
back as a reading or a decision in that tree's records, by the user, deliberately. Two
codebases, one body of law, neither importing the other's build.

Long-horizon, Haxe's multi-target emit becomes interesting again when there are legs to
emit to — native shells, embedded surfaces, targets where a WASM core is the wrong
shape. That is a real future, and it is not tonight's.

## 9. The moat, stated without flinching

The concept is copyable and will be copied. What compounds instead of hiding:

1. **The document model** that makes three verbs one document. Copyable in principle,
   expensive in practice, and the copier must also give up their export step.
2. **The gate discipline** that lets the thing change fast without breaking — a
   velocity advantage that grows with the codebase instead of decaying.
3. **The local-first log**, correct offline, which a server-first competitor cannot
   retrofit without rewriting their product.

None of these is a secret. All of them are a year of compounding. That is the bet.

## 10. What would falsify all of this

Written down so it is not quietly avoided:

- If a real document cannot be folded fast enough to feel live, the fold-from-genesis
  model is wrong and snapshots stop being optional.
- If the three verbs turn out to want genuinely different document shapes, §1 is wrong
  and this is three products after all.
- If users do not care that it works offline, §6 is expensive insurance nobody buys.
- If a model's proposals are rejected by the grammar so often that the loop is annoying
  rather than magic, "the type system disposes" is a slogan and the grammar is too tight.

Each of these is checkable. None of them is checkable today.

---

## 11. The MVP horizon — what "done" means now

The long horizon is a year; the MVP is the shortest shape of §1 that a person can hold
and feel. Locked 2026-08-07. Three things have to be true at once, in one served page:

1. **Hot reload.** The device frame is the running app, and every settled edit — a
   drag committed, a proposal accepted, a playhead dropped, a project opened — folds
   and re-renders in the same breath. There is no save button and no refresh; the
   document is the state and the frame is its projection. The status strip shows the
   log's live event/op count so "hot" is visible, not asserted. The mechanical half
   of the claim is gated headlessly at 320/768/1440px — one constraint record, one
   re-solve, one byte-identical re-emit, zero events journaled on resize
   (`ts/workspace/test-hot-reload-gate.ts`); the served-browser half is the user's
   act.
2. **The generative side panel.** A model proposes from a panel, not from a hidden
   script: a prompt in, a typed diff out, the grammar gate refusing by name, and
   Accept/Reject landing or discarding the op — which is an ordinary event on the same
   log either way, so undo crosses the model boundary exactly as it crosses the import
   boundary.
3. **Projects.** A project is one document on disk. The user opens, creates, and
   switches projects; each switch persists one log and replays the other; reopen is
   byte-identical. This is the local-first sentence (§6) in its smallest usable form —
   before the relay exists, the disk is already the source of truth.

None of the three is a bridge or a sync: they are the same log, one face, three verbs.
When all three work in a real browser and the user's own eyes pass the face, the MVP is
the claim §1 makes, demonstrated instead of described.
