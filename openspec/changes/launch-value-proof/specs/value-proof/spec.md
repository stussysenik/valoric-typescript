# Spec: launch-value-proof — one paid outcome with reproducible evidence

The falsifiable claim: **a named creator can turn one brief into a runnable artifact,
reopen the same document, and reach a clear paid boundary without a handoff.**

## ADDED Requirements

### Requirement: the publish artifact carries the emitted application

The launch journey SHALL pack the deterministic files produced by its preview step into
the publish artifact. The unpacked manifest SHALL list every emitted file with its byte
size, and the unpacked asset bytes SHALL equal the preview bytes. An artifact with a
valid log but zero emitted application files SHALL be refused by the launch proof gate.

#### Scenario: preview files survive publish and reopen

- GIVEN the frozen counter prompt and a valid folded state
- WHEN the journey previews, publishes, and unpacks
- THEN the manifest lists at least one emitted React file
- AND every listed file has the preview's exact bytes
- AND the log folds to the same state before and after reopen

### Requirement: the launch surface exposes the proof state

The launch surface SHALL show, after a successful run, the number of proven steps, the
artifact byte count, the emitted file count, the event count, the artifact fingerprint,
and an explicit reopen equality result. After reload, it SHALL show the persisted
reopen result without requiring the user to rerun the prompt. Refusals SHALL name their
rule and path and SHALL not be presented as successful value.

#### Scenario: a creator sees a complete outcome

- GIVEN a supported brief
- WHEN the creator runs the launch journey
- THEN the surface shows publishable output and `REOPEN MATCHED HEAD`
- AND the emitted file count is greater than zero
- AND a reload shows the persisted reopen result

### Requirement: the journey remains one document

Preview, edit, publish, reopen, and the proof packet SHALL derive from the same
append-only log and pure fold. No second document model, provider-specific cache, or
browser-only shadow state SHALL be introduced for this change.

#### Scenario: browser output agrees with the log

- GIVEN a successful launch run
- WHEN the browser probe reads `data-path`, the report, and the artifact manifest
- THEN the paths are present in the folded document and the manifest matches the same
  run
- AND no bridge or export step is required between edit and publish

### Requirement: proof evidence is deterministic and bounded

The proof packet SHALL record the command, source revision, prompt or fixture id,
viewport, step results, refusal results, event count, emitted asset list, artifact
fingerprint, reopen equality, and timings. Building the packet twice from the same
input SHALL produce the same application bytes and equivalent structured evidence.
The packet SHALL label visual quality, live provider quality, price, and margin as
`NOT PROVEN` unless their declared user gate has run.

#### Scenario: repeated local proof has stable bytes

- GIVEN the same frozen prompt and source revision
- WHEN the local proof runs twice
- THEN the application artifact bytes and fingerprint are equal
- AND the packet names any unrun user or provider gates instead of implying them

### Requirement: payment follows value and requires approval

The surface MAY offer early access only after a successful publish/reopen result. It
MUST NOT charge, create a subscription, or send a provider request without an explicit
user approval boundary and configured credentials. Local tests SHALL use a refusal or
fixture path for checkout and provider calls.

#### Scenario: checkout is unavailable without configuration

- GIVEN no configured payment provider
- WHEN the creator selects early access
- THEN the surface shows a named `checkout_unavailable` or equivalent refusal
- AND no document bytes change
- AND no charge is attempted

### Requirement: commercial validation is a human gate

The change SHALL provide a small ledger for one named user to complete the value event
twice. It SHALL record price, provider cost, compute, storage, review cost, conversion
intent, repeat completion, and gross margin when known. Unknown values SHALL remain
`NOT PROVEN`; a green local gate SHALL never count as willingness to pay.

#### Scenario: first patient evidence remains honest

- GIVEN one named user completes and repeats the launch value event
- WHEN the ledger is updated
- THEN the two completions and the user's verdict are recorded
- AND economics are measured where evidence exists
- AND unmeasured economics remain explicitly `NOT PROVEN`
