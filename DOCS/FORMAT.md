# Valoric Event Log Format (v0.1)

This document specifies the append-only event log format for Valoric, sufficient for a third party to parse and generate valid event logs.

## 1. Syntax: NDJSON / JSON Lines

The event log is serialized as a sequence of lines, where each line represents exactly one event.

- **Newline Separated:** Every line is terminated by a newline character (`\n`).
- **No Internal Newlines:** An event's JSON representation must contain no newlines, carriage returns, or spaces outside of JSON strings.
- **Strict RFC 8785 Canonicalization:** Each line must be a byte-stable JSON string formatted according to RFC 8785. Keys are sorted lexicographically, whitespace is stripped, and numbers are formatted without exponents or decimal points.
- **Torn File Tolerance:** If the log is cut off midway through a write (e.g. power failure), any trailing line that fails to parse as a valid JSON object is ignored, and the log is read up to the last successful line.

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
| `kind` | `String` | Event kind: `"set"` \| `"mark_open"` \| `"mark_close"`. |
| `payload` | `Object` | Payload specifying the modified path and fields. |

## 3. Payload Structure

The `payload` object contains:

- `path`: `String` representing the node path address.
- `fields`: `Object` mapping string keys to `i64` integer values.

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
evaluate to `a.x`'s value. A v0.3.0 motion node (`motion:<target>` with `active: 1`) is
an implicit `lerp(start, end, Clock, duration)` over its own fields. Neither is
migrated or rewritten; the stored bytes are the v0.3.0 bytes.
