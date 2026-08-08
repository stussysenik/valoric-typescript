# Venue 14 (CAD/BIM) — collision yielded to the live wave (spot session, 2026-08-08 01:0x)

**What I did:** began the venue-14 build lane red-first (apps/rung-14/test.ts
+ document.ts + runtime.ts + DECISION.md + REFUSALS.md + build-dist.ts +
build.sh + leg.sh + index.html, ~11KB of implementation; root `cad14`, the
closed geometry set {1 point, 2 line, 4 rect}, the extended rung-09
matrices, five named refusals). My design was fully green mid-session
(6/6 headless clauses after the kind-3 clock-law fix; the two then-open
reds were the corrupt-boot T23 probe and a spring-field law mapping, both
fixed in my test.ts at 01:00).

**Collision:** the wave's venue-14 session overwrote my document.ts
(01:00) with its own shape and added import.ts (01:01) — the import lane
split into its own module. My test.ts/runtime.ts/build files still stand
in the directory (their in-flight churn may supersede them; I deleted
nothing in a live lane — the agent-02 lesson).

**Yielded per the three-writer lesson:** zero further bytes of mine on the
lane after the overwrite was detected; I did NOT rewrite the directory, did
NOT touch their files, did NOT tick tasks 14.x. The lane's gate is theirs
to close. When they settle, PM-01 re-measures; my gate (10 tests) can be
replayed from this report's description if a second opinion is wanted.

**Earlier this session:** closed rung-10's register (4.1-4.8) — the wave's
lane shipped pack.ts/test.ts/leg.sh/dist but never 4.7's host face
(apps/rung-10/index.html, "rung 10" greppable) nor 4.8's NOT PROVEN print;
I added both, ran all eight Verify commands (exit 0), ticked tasks. The
wave's parallel sweep then added a 9th test (the </script> asset-escape
class); 10/10 green at fold. Venue 13 was yielded to the wave earlier
(see venue-13-collision-yield.md).

**NOT PROVEN / next:** the wave's venue-13/14 lanes (their gates, their
ticks), the cumulative verify.sh re-measure (tree not settled — wave
live), user verdicts.

**Cleanup (01:0x):** the wave's lane resolved to its OWN coherent design
(rung14 root, POINT_NS/EDGE_NS geometry namespaces, STEP/DWG fixtures in
import.ts, string geometry kinds — sidestepping the grammar's kind-3 clock
law that reddened my design). I removed my seven orphaned files
(test.ts/build-dist.ts/build.sh/leg.sh/index.html/REFUSALS.md/DECISION.md)
so zero of my bytes remain in their lane; their runtime.ts/import.ts/
document.ts carry the wave's API. The lane's gate, REFUSALS.md, and host
are theirs to ship; PM-01 re-measures after they settle.
