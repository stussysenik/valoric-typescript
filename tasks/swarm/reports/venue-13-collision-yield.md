# Venue 13 (Apple) — collision yielded to the live wave (spot session, 2026-08-08 00:5x)

**What I did:** began the venue-13 build lane red-first (apps/rung-13/test.ts +
document.ts + runtime.ts + emit.ts, ~30KB of implementation; root `venue13`,
actions move-box/set-clock, six venue13_* refusals mapped to enforce points).
The directory was ALREADY live at 00:43 (dir mtime) — an unallocated wave
session is building it under a DIFFERENT design (root `rung13`, single intent
node `rung13/intent/1`, action 1 = advance, act journals w:golem, modules
document.ts/emit.ts/intent.ts/surface.ts/runtime.ts/main.tsx). At 00:46–00:47
my four files were overwritten byte-for-byte by the wave's.

**Yielded per the three-writer lesson:** zero bytes of mine remain in
apps/rung-13/ (verified: all 8 files carry the wave's shape). I did NOT
rewrite the directory, did NOT touch their files, and did NOT tick tasks
13.x. The lane's gate is theirs to close.

**NOT AUDITED by me:** the wave's in-flight shape (live writer). When they
settle, PM-01 re-measures; the leg wiring is PM-01's act.

**Remaining slots taken by me this session:** venue 15 (commerce) build
(apps/rung-15/), or another lane listed in this session's checkpoint.

**SECOND COLLISION (this session, 01:0x):** the wave resumed writing
apps/rung-13 at 01:06 while I reconstructed the lane's lost document.ts —
their document.ts (rung13 root, fill/slide intents, arg slot 0) and
surface.ts overwrote my reconstruction (venue13 root, boost/slide, slot 1)
and my red-first test.ts; I removed my orphaned test.ts (their leg treats
absence gracefully) and wrote zero further bytes into the lane. Their lane
is mid-completion (their own gate is theirs to ship); PM-01 re-measures
after they settle. Observation for the audit trail: at 01:06 their
document.ts had no ACTION_NS/TARGETS exports while surface.ts imports
them — mid-write churn class, not filed as a finding.

**Settle probe (01:1x):** the wave shipped its own test.ts (01:09) and
reconstructed document.ts (01:08) + surface.ts (01:10). Independent
re-measure: their gate is RED — 10/13 fail ("the venue document passes its
own gate" at clause 1; second_model/act/refusal clauses follow). Their
lane is mid-iteration (surface.ts touched 60s before the probe) — recorded
per the F3 precedent, NOT touched by me. PM-01 re-measures after their
lane settles; this session takes no further bytes in apps/rung-13.
