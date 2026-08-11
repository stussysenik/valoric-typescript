# openspec/ — the phases / methodology machinery (car-part: phases)

OWNS:
The single authority for the shape of every change before it is implemented.
`SPEC-CONTRACT.md` — the authoring contract: every open change has `proposal.md`,
`specs/<capability>/spec.md`, and `tasks.md` (ordered tasks, one owner, bounded
scope, acceptance condition, exact headless `Verify:` command, touched paths).
Mandates required spec content (user/job, state-vs-projection, boundaries, named
refusals, determinism, out-of-scope, exact gate). Defines the report vocabulary
`PROVEN | NOT PROVEN | TOUCHED | REFUSED | NEXT`. Verification policy: default
evidence is unit/pure-integration tests, type checks, lint, property tests,
replay/convergence, deterministic byte comparisons — **no** Chrome DevTools MCP /
GUI / screenshot evidence unless explicitly requested. `config.yaml` —
`schema: spec-driven`. `changes/` — change folders (e.g. `golem/`, `projections/`,
`rung-06`, `model-contract/`), each shaped per the contract. The 12-lane factory
model (lane 01 spec/impl contracts; 02–08 disjoint product surfaces; 09 cumulative
gates; 10 durable records; 11 dispatch/audit; 12 research-only, no product code).

REFUSES:
- A change cannot enter the queue without one owner and with no overlapping path
  ownership.
- A task touching >5 files is refused unless pure spec/generated.
- Must begin with a red test or static failing contract where behavior changes.
- Must **stop on ambiguity** and route the defect back to the spec author.
- Must not invent requirements, expand scope, use GUI evidence, or treat generated
  code volume as success.
- Visual claims stay `NOT PROVEN` until the user reviews them.

INTERFACE:
Consume a change by reading its three files in order:
`openspec/changes/<name>/proposal.md` → `specs/<cap>/spec.md` → `tasks.md`.
Implement exactly one task; report `PROVEN | NOT PROVEN | TOUCHED | REFUSED | NEXT`.
Lane ownership is declared in `tasks/swarm/MANIFEST.md`. Note
`openspec/changes/model-contract/` is designated the *sole executable product
truth* for model-assisted building.

DONE-LIST:
`openspec/` is methodology machinery, **not a tested artifact itself** — it has no
standalone test gate. Its correctness is enforced transitively: every `tasks.md` it
mandates carries an exact `Verify:` command, and those commands are consumed by
`verify.sh` (the gates quoted in the car-part folders). The folder's own claim —
"every change meets the contract shape" — is **NOT PROVEN mechanically**; it
relies on the red-first discipline of each task and the lane-09 cumulative gate.
(No `test openspec` command exists.)
