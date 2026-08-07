# Spec: durable

The log survives the process. Events are the only durable truth; versions, history, and
state are reads of the log and are never persisted (`CLAUDE.md` §3, §2 — no second
model of the document).

## ADDED Requirements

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

#### Scenario: The surface exposes only append

- GIVEN the durable layer's public surface
- WHEN `durable.rs` is grepped with the same needles as `log.rs`
- THEN no API deletes, reorders, or edits a recorded event
- AND the only write path is `append`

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
across reload, torn-tail repair, concurrent appenders (threads AND real processes). It
SHALL print NOT PROVEN for: power-loss durability at the hardware boundary (the fsync
policy is applied and process-death is gated; what the platter does with synced bytes
under power loss is unobservable to any gate) and the wasm32/browser leg (no
filesystem; the surface seam owns that persistence).

#### Scenario: Green run names its blind spots
- **WHEN** verify.sh exits zero with the durable leg green
- **THEN** output includes the two NOT PROVEN lines above, explicitly

### Requirement: The record is durable when `append` returns

`LogFile::append` SHALL flush AND sync the file before returning — a record is on
stable storage when its caller hears success, not merely in the page cache. The torn-
tail cut at open SHALL sync too, so a power cut after the repair cannot resurrect the
torn bytes.

#### Scenario: A killed writer's returned appends survive
- **GIVEN** a real child process appending to a `LogFile`
- **WHEN** its appends return, a marker is written, and the child is SIGKILLed (no
  destructor, no final flush)
- **THEN** reopening the log yields exactly the returned records, dense, with no torn
  tail, byte-identical to the canonical log

### Requirement: Real processes prove the concurrency claim

The concurrent-appender law SHALL be proven across real `exec` boundaries, not only
with threads in one process: flock, the page cache, and the torn-tail machinery are
then the OS's, not the test's.

#### Scenario: Four processes, one file, one dense log
- **GIVEN** 4 real processes, each with its own `LogFile` handle on the same path
- **WHEN** each appends 250 events on disjoint paths and exits 0
- **THEN** the reopened file holds exactly 1000 events, `seq` reads `0..999`, no line
  is torn, and `fold(loaded)` equals `fold` of the sequential union

#### Scenario: A live handle recovers a killed writer's torn tail
- **GIVEN** a live `LogFile` handle and a real child process that appends three
  records, writes a torn record, flushes, and is then SIGKILLed
- **WHEN** the live handle appends
- **THEN** the torn tail is absorbed and cut by name, the append continues dense, and
  the file afterwards is exactly the canonical log

### Requirement: The relay store replaces atomically and synced

`RelayStore` SHALL write a replace to a tmp file, sync it, rename over the live file,
and sync the directory — a power cut after a `replace`/`sync` returns cannot surface a
torn file or resurrect the old one. A store file truncated at any byte offset SHALL
load as its complete prefix and the next sync SHALL heal the file to canonical bytes
without losing a prefix event.

#### Scenario: A torn store file never loses the complete prefix
- **GIVEN** a store file truncated at any byte offset (a crash mid-replace)
- **WHEN** the store loads, reads, and then heals via a sync with no new events
- **THEN** load and read return exactly the complete prefix, and the healed file is
  exactly the canonical prefix — no event of the prefix is ever lost

#### Scenario: A completed replace leaves canonical bytes and no tmp
- **GIVEN** a `RelayStore::replace` that returns success
- **WHEN** the store root is inspected
- **THEN** the live file is byte-canonical and no `.log.tmp` survives
