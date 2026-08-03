# Spec: durable

The log survives the process. Events are the only durable truth; versions, history, and
state are reads of the log and are never persisted (`CLAUDE.md` §3, §2 — no second
model of the document).

## Requirements

### Requirement: The log is one file, one canonical record per line

A `LogFile` SHALL open (creating if absent) a file at a path and persist every appended
event as one canonical NDJSON record per line, exactly the v0.1 line grammar of
`DOCS/FORMAT.md` §1. No other file SHALL be written by the durable layer.

#### Scenario: A log round-trips byte-identically
- **GIVEN** a `LogFile` holding N events across all three writers
- **WHEN** the file is closed, reopened, and re-serialized
- **THEN** `serialize(loaded) == serialize(original)`, and `fold(loaded)` is byte-identical
  to `fold(original)`

#### Scenario: A reopened log continues its sequence
- **GIVEN** a `LogFile` with N events, closed
- **WHEN** it is reopened and M more events are appended
- **THEN** the appended events read `seq N..N+M-1` — density survives reload

### Requirement: `append` is the only write

A `LogFile` SHALL expose no API that deletes, reorders, or edits a recorded event. The
surface test greps `durable.rs` with the same needles as `log.rs`.

### Requirement: A torn tail is skipped, named, and repaired

If the file ends mid-record, `LogFile::open` SHALL load all complete records, record the
byte range of the skipped tail, and truncate the torn bytes so the next append lands on
a clean boundary. A parse failure that is *not* the final line SHALL refuse the load
with a path-qualified error — tampering is refused, never silently dropped.

#### Scenario: A truncated final line is recovered
- **GIVEN** a file whose last line is cut off mid-record
- **WHEN** it is opened and appended to
- **THEN** all complete records load, the skip range is reported non-zero, and the file
  afterwards contains only complete records

#### Scenario: Mid-file corruption is refused
- **GIVEN** a file with a corrupt line followed by valid lines
- **WHEN** it is opened
- **THEN** open fails with a path-qualified error and no partial log is usable

### Requirement: Concurrent appenders converge to a dense log

Two or more handles on the same path SHALL be able to append concurrently: every event
from every appender is present, `seq` is dense `0..N-1`, no line is torn, and the final
file folds identically to the sequential union. `append` SHALL serialize the
count-and-write sequence with an exclusive file lock.

#### Scenario: Four threads, one file, one dense log
- **GIVEN** 4 threads, each with its own `LogFile` handle on the same path
- **WHEN** each appends 250 events on disjoint paths
- **THEN** the reopened file holds exactly 1000 events, `seq` reads `0..999`, and
  `fold(loaded)` equals `fold` of the sequential union

#### Scenario: Same-path races lose nothing
- **GIVEN** 2 threads appending to the same path concurrently
- **WHEN** both finish
- **THEN** every written event is present exactly once, no line is torn, and the final
  value on the path is one of the written values (last write wins, in file order)

### Requirement: The gate prints what it did not prove

The durable leg of verify.sh SHALL print PROVED for: round-trip byte identity, density
across reload, torn-tail repair, concurrent appenders. It SHALL print NOT PROVEN for:
power-loss durability (no fsync), multi-process writers, and the wasm32/browser leg
(no filesystem; the surface seam owns that persistence).

#### Scenario: Green run names its blind spots
- **WHEN** verify.sh exits zero with the durable leg green
- **THEN** output includes the three NOT PROVEN lines above, explicitly
