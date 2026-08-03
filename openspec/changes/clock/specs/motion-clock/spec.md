# Spec: motion-clock

Time is a value in the document, not a service in the runtime. One cell holds it, the shell advances it, and every surface that shows motion is a read of the edges that already point at it.

## Requirements

### Requirement: A document names its clock or has none
State SHALL carry an optional clock node at path `expr/clock` with `kind: 3`. Changing the clock is a standard set operation on the clock cell.

### Requirement: Time is milliseconds, injected by the caller
The clock cell SHALL hold elapsed milliseconds, advanced only by a delta the caller supplies. The core SHALL NOT read a wall clock or system timer.

### Requirement: Play advances the clock and nothing else
`Play` transport writes the clock cell only. When playing, the shell appends set events to `expr/clock.value` (or `expr/clock`). Stopping leaves the clock at its current value.

### Requirement: Motion-carrying is derived from the edges
A node is motion-carrying iff its properties are wired to the clock cell or it has a motion curve. The timeline draws one track row per motion-carrying node.
