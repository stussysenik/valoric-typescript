# Valoric Event Log Format (v0.1)

This document specifies the append-only event log format for Valoric, sufficient for a third party to parse and generate valid event logs.

## 1. Syntax: NDJSON / JSON Lines

The event log is serialized as a sequence of lines, where each line represents exactly one event.

- **Newline Separated:** Every line is terminated by a newline character (`\n`).
- **No Internal Newlines:** An event's JSON representation must contain no newlines, carriage returns, or spaces outside of JSON strings.
- **Strict RFC 8785 Canonicalization:** Each line must be a byte-stable JSON string formatted according to RFC 8785. Keys are sorted lexicographically, whitespace is stripped, and numbers are formatted without exponents or decimal points.
- **Torn File Tolerance:** If the log is cut off midway through a write (e.g.
  power failure), a FINAL line with no trailing newline that fails to parse is
  a torn tail — a crash artifact — and is ignored; the log is read up to the
  last successful line.
- **Corrupt Complete Line:** a NEWLINE-terminated line that fails to parse, or
  an unparseable line followed by further content, is damage, not a crash
  artifact. The strict parse (`parse_log_strict` — the fold, the load, and the
  relay seams) refuses by name with the line position; the caller changes no
  byte. The tolerant `parse_log` (the in-memory store's reopen path, fed by
  the app's own writes) stops at the last valid line. The two parses must
  never disagree about what counts as a torn tail.

## 2. Event Structure

Each line is a JSON object with the following fields:

```json
{
  "seq": 0,
  "t": 1000,
  "w": "human",
  "kind": "set",
  "payload": {
    "path": "node/1",
    "fields": {
      "x": 10,
      "y": 20
    }
  }
}
```

### Field Specifications:

| Key | Type | Description |
|---|---|---|
| `seq` | `Integer` | Monotonic, dense sequence number starting at `0`. |
| `t` | `Integer` | Injected timestamp in milliseconds (never read by the fold). |
| `w` | `String` | Writer ID: `"human"` \| `"golem"` \| `"import"`. |
| `kind` | `String` | Event kind: `"set"` \| `"remove"` \| `"mark_open"` \| `"mark_close"`. |
| `payload` | `Object` | Payload specifying the modified path and fields. |

## 3. Payload Structure

The `payload` object contains:

- `path`: `String` representing the node path address.
- `fields`: `Object` mapping string keys to `i64` integer values, or to `null` on a
  `remove` event (see §5). The map is sorted, so a payload has exactly one canonical
  spelling.

### Float Rejection:
Float representations (e.g. `10.5` or `10e2`) are strictly forbidden. Any log containing a decimal point or scientific notation exponent in a numeric literal is invalid and must be rejected during parsing.

## 4. Arithmetic conventions

When the expression layer evaluates integer division, the quotient truncates toward
zero. For example, `-7 / 2 == -3`.

## 4. Expression Data (v0.4.0)

Expression trees are stored as ordinary document data: paths and fields in the same
state the fold produces. No new event `kind` exists; a tree is just nodes a reader can
reconstruct. The canonical format is unchanged by this section — the v0.1.0 bytes above
still parse and fold to the same bytes.

### 4.1 Node encoding

Every expression node is a path carrying a `kind` field:

| `kind` | Node | Other fields |
|---|---|---|
| `0` | Literal | `value`: the integer literal |
| `1` | Reference | a single field key `target:<path>.<field>` (value `1`), naming the referenced document field. Split at the **last** `.`; a key without a `.` is malformed |
| `2` | Call | `op`: operator code (below); children at dense slot paths `<node-path>/<i>` for `i = 0, 1, …` until the first missing slot |
| `3` | Clock | none — the clock is the value supplied by the caller of `eval`, never read by the core |

Example: `Call(add, [Lit(7), Ref(box/1.x)])` at root `expr/e1`:

```
expr/e1            { "kind": 2, "op": 0 }
expr/e1/0          { "kind": 0, "value": 7 }
expr/e1/1          { "kind": 1, "target:box/1.x": 1 }
```

### 4.2 Operators

| `op` code | Name | Arity | Semantics |
|---|---|---|---|
| `0` | `add` | 2 | `a + b` |
| `1` | `sub` | 2 | `a - b` |
| `2` | `mul` | 2 | `a * b` |
| `3` | `div` | 2 | `a / b`, **truncating toward zero** (so `-7 / 2 == -3`). Division by zero is a named error |
| `4` | `min` | 2 | smaller |
| `5` | `max` | 2 | larger |
| `6` | `lerp` | 4 | `a + (b - a) * clamp(t, 0, d) / d`, requiring `d > 0` |

All arithmetic is checked `i64`: an overflow or a division by zero is a named evaluation
error, never a panic and never a silent wrong number.

### 4.3 Evaluation

`eval(state, expr, clock)` is pure, total, and deterministic: the same state and clock
produce the same value or the same named error on every leg. A reference chain or a tree
deeper than 64 levels terminates with a named cycle error (`MAX_DEPTH = 64`).

### 4.4 Wires and motion, re-read

A v0.3.0 wire node (`wire:<from>-><to>` with `active: 1`) is an implicit reference:
`<to>` follows `<from>` through evaluation, so a wire from `a.x` to `b.x` makes `b.x`
evaluate to `a.x`'s value. A motion node (`motion:<target>` with `active: 1`) is
an implicit `lerp(start, end, Clock, duration)` over its own fields, with two
optional typed tokens (product-horizon: motion timeline editing):

| Field | Meaning | Default |
|---|---|---|
| `at` | trigger — the clock offset at which the ramp begins; before it the value holds at `start` | 0 |
| `curve` | easing token from the closed set: `0` linear, `1` ease_in, `2` ease_out, `3` ease_in_out | 0 |

The phase is clamped to `[0, duration]` after the trigger, the curve eases the
phase in fixed point (scale 4096, exact integer arithmetic — no float in the
document model), and the value settles at `end` at `at + duration`. `at < 0`,
`curve` outside `0..=3`, `duration <= 0`, and a no-op `active: 1` write on a
live motion are refused by the grammar (`invalid_motion_at`,
`invalid_motion_curve`, `invalid_motion_duration`, `noop_motion`). Missing
tokens evaluate as their defaults, so every v0.3.0 motion evaluates exactly as
it did before this section existed. Neither wires nor motions are migrated or
rewritten; the stored bytes are the v0.3.0 bytes with optional keys added.

## 5. Removal — the delete verb (additive)

The format journals a delete as its own kind — `"remove"` — not as a null inside a
`set`. One spelling per fact: a `set` carries only integers, a `remove` only nulls.
This is an additive kind: the v0.1.0 bytes above parse, fold, and re-serialize
unchanged; a log without remove events is byte-identical before and after this
section.

```json
{"seq":3,"t":1030,"w":"human","kind":"remove","payload":{"path":"box/1","fields":{"x":null}}}
```

### 5.1 The parse law

Enforced at every boundary that constructs an event (parsing, the wasm `append`
boundary, and `Payload::check`):

- A `set` event: every field value is an integer. A `set` carrying a null is a
  malformed log.
- A `remove` event: every field value is `null`, or the `fields` map is empty.
  A `remove` carrying an integer is a malformed log.
- `mark_open` / `mark_close`: the payload is ignored by the fold; the maps are
  conventionally empty.

### 5.2 The fold

- `remove` deletes the named fields at the payload's path.
- A node left with no fields is absent — the fold removes it.
- An empty `fields` map deletes the whole node, regardless of its fields — the one
  total spelling of "remove this box", and the one a document-replacing proposal uses.
- Deleting an absent field is a no-op, like setting a value that is already there.

### 5.3 Ops and undo

`coalesce` groups remove events like set events (same writer, same path, < 12ms) and
names the group `remove:<path>`; a whole-node remove marks every current field of the
path modified. The inverse patch is derived from the running state — the event carries
no `old` values, so two machines removing the same field after writing different
values still write the same bytes (merge dedupe by content). Undo of a removal is a
re-set of the old values; undo/redo are journaled as ordinary gestures with
`w: "human"`, so an undone edit survives a reload.

### 5.4 The grammar gate

Removal needs no special rule: `validate_op` applies the op to a candidate state and
`validate_state` refuses structural breaks — removing an expression root orphans its
children (`orphan_node`), removing a router's last screen empties it
(`empty_router`), removing a wire's `active` field breaks it (`missing_active`).
Removal is gated by the same grammar as every other edit.

## 6. The relay payload (post-v1.0.0)

The relay carries the v0.1.0 log itself — no wire type, no envelope, no second
format (openspec/changes/relay). A sync is one HTTP request:

- `POST /v0/sync/<project>` with the client's canonical NDJSON log as the
  body (`content-type: application/x-ndjson`).
- **The parse law:** a body is accepted only if it is byte-stable under
  parse→re-serialize — `body == serialize_log(parse_log_strict(body))`. A
  torn tail, a corrupt complete line, or a non-canonical spelling is refused
  `400 relay_malformed` and changes no byte of the store. The strict parse
  refuses a corrupt complete line by name (a strict prefix trick would hide
  the damage behind the truncation); a torn tail is skipped, so a body cut
  mid-write still syncs its readable prefix.
- **A push is a pull:** the 200 response is the merged canonical NDJSON log
  (`serialize_log(merge(stored, received))`), so an empty push clones the
  project and a re-sync of a converged pair changes zero bytes.
- **The store is a ledger:** each project persists as one
  `<store>/<project>.log` in this format, atomically replaced (tmp + rename)
  — any reader of this format reads a relay's store with no sync code.
- The relay never reads a wall clock; `t` is data already recorded in the
  events. Project ids are letters, digits, `-`, `_` — a relay refuses
  anything else by name.

## 7. Release boundaries

**The v0.1.0 fixture is frozen: `core/tests/fixtures/v0.1.0.log` — a real
mixed-writer session (human drag gesture, golem proposal, import, second human
write) pinned by a SHA-256 literal and asserted on both legs.** The claim a
third party can falsify: any release that adds to this format — §4.1
expressions, §4.4 wires/motion, §5 removal were all additive — leaves the
fixture parsing, folding, and re-serializing byte-identically.

The freeze is enforced by gates, not sentences:

- `cargo test -p valoric-core --test format-boundary` — native leg: parse,
  fold, re-serialize of the fixture are stable; a drifted fixture is caught;
  a torn tail is skipped. Runs on the wasm32 leg too, pinned by FNV-1a
  literals (the wasm leg cannot drift from native).
- `node --experimental-strip-types --test ts/test-format-boundary.ts` — the
  wasm-binding mirror: `canonicalizeLog(fixture) == fixture` and the folded
  state is pinned. A future emit target that reads this format is measured
  against the same bytes.

**NOT PROVEN:** nothing in this section survives a non-additive change — a
release that rewrites an existing construct must re-pin the fixture and say
so in the release notes; the freeze catches the drift, it does not bless it.
