//! ts/launch.ts — the launch-loop journey (openspec/changes/launch-loop §1–2).
//! One typed packet walks a document from acquire to reopen: a prompt or a
//! registry import becomes a log, the log folds and previews, one human edit
//! journals, golem proposes, the proposal accepts, the log publishes, and the
//! artifact reopens to the same state. Every step proves or refuses by name; a
//! refused step appends zero bytes and the journey continues on the log as it
//! stands. The clock is supplied, never read — every event carries the caller's
//! stamp, so with the frozen tape and a memory store the whole journey is
//! deterministic under node.

import { canonicalizeLog, foldEvents, LogEngine, validateOpAgainstState, type Refusal } from './canvas/binding.ts';
import { validateState, type Op, type State, type Writer } from './index.ts';
import { propose } from './golem/index.ts';
import { importSource } from './adapters/registry.ts';
import type { Append } from './adapters/contract.ts';
import { emitReactFiles } from './adapters/react/emit.ts';
import type { PersistIo } from './persist.ts';
import { createPublishArtifact, unpackPublishArtifact } from './publish.ts';

export interface JourneyInput {
  readonly projectId: string;
  readonly source:
    | { readonly kind: 'prompt'; readonly text: string }
    | { readonly kind: 'source'; readonly registryId: string; readonly text: string; readonly rootPath: string };
  readonly target: string;
  readonly store: PersistIo;
  readonly clock: () => number;
}

export interface JourneyStep {
  readonly name: string;
  readonly proven: boolean;
  readonly refusal: Refusal | null;
  readonly detail: string;
}

export interface JourneyReport {
  readonly steps: readonly JourneyStep[];
  readonly log: string;
  readonly artifact: Uint8Array | null;
}

/** One gesture on the log — mark-open, per-path writes, mark-close — stamped
 * with the caller's clock. The same shape journal.ts journals, without reading
 * the wall clock. */
function journalGesture(log: LogEngine, t: number, writer: Writer, op: Op): void {
  log.append(t, writer, 'mark_open', 'doc', {});
  for (const [path, fields] of Object.entries(op.fwd)) {
    const sets: Record<string, number> = {};
    const removes: Record<string, null> = {};
    for (const [field, value] of Object.entries(fields)) {
      if (value === null) removes[field] = null;
      else sets[field] = value;
    }
    if (Object.keys(sets).length > 0) log.append(t, writer, 'set', path, sets);
    if (Object.keys(removes).length > 0) log.append(t, writer, 'remove', path, removes);
  }
  log.append(t, writer, 'mark_close', 'doc', {});
}

/** The project version every journey journals once, inside its first gesture
 * (rung-10 spec §1). Version is document data — the pack reads these fields
 * from the folded document; no caller ever spells `runtimeVersion`. The path
 * is the same one the rung-10 app journals (apps/rung-10/document.ts). */
const VERSION_PATH = 'meta/version';
const PROJECT_VERSION: Readonly<Record<string, number>> = { major: 0, minor: 1, patch: 0 };

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function statesEqual(a: State, b: State): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function step(name: string, refusal: Refusal | null, detail: string): JourneyStep {
  return { name, proven: refusal === null, refusal, detail };
}

/** The acquire gate (launch-loop law): a proposal whose applied document the
 * grammar refuses may not journal — the refusal names the rule and the path
 * and zero bytes land (the sweep-13 FINDING-1 class; a live model's
 * non-conforming wire refuses here, never at the checkpoint replay). Pure:
 * the same op and empty state always produce the same verdict. */
export function validateProposalOp(op: Op): Refusal | null {
  return validateOpAgainstState({}, op);
}

export async function runJourney(input: JourneyInput): Promise<JourneyReport> {
  const engine = new LogEngine();
  const steps: JourneyStep[] = [];
  const root = input.source.kind === 'prompt' ? 'launch/root' : input.source.rootPath;
  const editPath = input.source.kind === 'prompt' ? 'count.x' : `${root}.x`;
  const proposalPrompt = input.source.kind === 'prompt' ? input.source.text : 'add one more';
  const sink: Append = (kind, path, fields) => engine.append(input.clock(), 'import', kind, path, fields);

  let state: State = {};
  let op: Op | null = null;
  let artifact: Uint8Array | null = null;
  let emittedFiles: ReturnType<typeof emitReactFiles> = [];
  let refusal: Refusal | null = null;
  let detail = '';

  refusal = null;
  detail = '';
  if (input.source.kind === 'prompt') {
    try {
      const proposed = await propose(input.source.text, {});
      const versioned = { ...proposed, fwd: { ...proposed.fwd, [VERSION_PATH]: PROJECT_VERSION } };
      const bad = validateProposalOp(versioned);
      if (bad !== null) {
        refusal = bad;
        detail = `golem ${proposed.id} refused ${bad.rule} at ${bad.path}, zero bytes`;
      } else {
        journalGesture(engine, input.clock(), 'golem', versioned);
        detail = `golem ${proposed.id}, ${Object.keys(proposed.fwd).length} paths, versioned`;
      }
    } catch {
      refusal = { rule: 'golem_no_tape', path: 'prompt' };
      detail = 'no tape entry for the prompt';
    }
  } else {
    // The import leg journals the registry's events first; a total refusal
    // appends zero bytes. An accepted import then gets the project version
    // header as its own typed gesture — the imported project carries its
    // version like the generated one does (rung-10 spec §1).
    const plan = importSource(sink, input.source.registryId, input.source.text, input.source.rootPath);
    if (plan.events.length === 0 && plan.refusals.length > 0) {
      refusal = { rule: plan.refusals[0]!.reason, path: plan.refusals[0]!.path };
      detail = `${plan.refusals[0]!.reason} for ${plan.refusals[0]!.construct}`;
    } else {
      engine.append(input.clock(), 'import', 'mark_open', 'doc', {});
      engine.append(input.clock(), 'import', 'set', VERSION_PATH, PROJECT_VERSION);
      engine.append(input.clock(), 'import', 'mark_close', 'doc', {});
      detail = `${plan.events.length} events, ${plan.refusals.length} refusals`;
    }
  }
  steps.push(step('acquire', refusal, detail));

  refusal = null;
  detail = '';
  if (engine.events().trim() === '') {
    refusal = { rule: 'empty_log', path: 'log' };
    detail = 'nothing to fold';
  } else {
    state = foldEvents(engine.events());
    const bad = validateState(state);
    if (bad !== null) {
      refusal = bad;
      detail = `${bad.rule} at ${bad.path}`;
    } else {
      detail = `${Object.keys(state).length} nodes`;
    }
  }
  steps.push(step('fold', refusal, detail));

  refusal = null;
  detail = '';
  if (Object.keys(state).length === 0) {
    refusal = { rule: 'nothing_to_preview', path: root };
    detail = 'the folded state holds no nodes';
  } else {
    const nodePaths = Object.keys(state).filter((path) => {
      const fields = state[path]!;
      return !path.startsWith('expr/') && (typeof fields['tag'] === 'number' || ['x', 'y', 'w', 'h'].some((key) => typeof fields[key] === 'number'));
    });
    const roots = nodePaths.filter((path) => !nodePaths.some((other) => path !== other && path.startsWith(`${other}/`)));
    const first = roots.flatMap((path) => emitReactFiles(state, path));
    const second = roots.flatMap((path) => emitReactFiles(state, path));
    if (JSON.stringify(first) !== JSON.stringify(second)) {
      refusal = { rule: 'nondeterministic_emit', path: root };
      detail = 'two emits diverged';
    } else {
      emittedFiles = first;
      const bytes = first.reduce((n, f) => n + f.body.length, 0);
      detail = `${first.length} files, ${bytes} bytes, deterministic`;
    }
  }
  steps.push(step('preview', refusal, detail));

  refusal = null;
  detail = '';
  const nodePath = editPath.slice(0, editPath.lastIndexOf('.'));
  const field = editPath.slice(editPath.lastIndexOf('.') + 1);
  const node = state[nodePath];
  if (node === undefined || node[field] === undefined) {
    refusal = { rule: 'no_node_to_edit', path: editPath };
    detail = 'no existing node carries the edited field';
  } else {
    const value = node[field]! + 8;
    const candidate: State = { ...state, [nodePath]: { ...node, [field]: value } };
    const bad = validateState(candidate);
    if (bad !== null) {
      refusal = bad;
      detail = `${bad.rule} at ${bad.path}`;
    } else {
      engine.append(input.clock(), 'human', 'set', nodePath, { [field]: value });
      state = candidate;
      detail = `${editPath} -> ${value}, ${engine.len()} events`;
    }
  }
  steps.push(step('edit', refusal, detail));

  refusal = null;
  detail = '';
  try {
    const candidate = await propose(proposalPrompt, state);
    const bad = validateOpAgainstState(state, candidate);
    if (bad !== null) {
      refusal = { rule: 'invalid_op', path: candidate.id };
      detail = `op ${candidate.id} failed ${bad.rule}`;
    } else {
      op = candidate;
      detail = `op ${op.id} validated against ${Object.keys(state).length} nodes`;
    }
  } catch {
    refusal = { rule: 'golem_no_tape', path: 'prompt' };
    detail = 'no tape entry for the proposal prompt';
  }
  steps.push(step('propose', refusal, detail));

  refusal = null;
  detail = '';
  if (op === null) {
    refusal = { rule: 'golem_no_tape', path: 'prompt' };
    detail = 'no proposal to accept';
  } else {
    journalGesture(engine, input.clock(), 'golem', op);
    detail = `accepted ${op.id}`;
  }
  steps.push(step('accept', refusal, detail));

  const log = engine.events();
  refusal = null;
  detail = '';
  if (log.trim() === '') {
    refusal = { rule: 'nothing_to_publish', path: 'log' };
    detail = 'the final log holds no events';
  } else {
    // Version is document data: the pack reads it from the folded log; the
    // journey never spells runtimeVersion. The preview is the state the
    // surface shows — the pack gates fold-equality against it (rung-10 §3).
    const assets = Object.fromEntries(emittedFiles.map((file) => [file.path, new TextEncoder().encode(file.body)]));
    const packet = { projectId: input.projectId, target: input.target, log, assets, preview: foldEvents(log) };
    const first = createPublishArtifact(packet);
    const second = createPublishArtifact(packet);
    if (!bytesEqual(first, second)) {
      refusal = { rule: 'nondeterministic_publish', path: 'log' };
      detail = 'two publishes diverged';
    } else {
      artifact = first;
      detail = `${artifact.byteLength} bytes`;
    }
  }
  steps.push(step('publish', refusal, detail));

  refusal = null;
  detail = '';
  if (artifact === null) {
    refusal = { rule: 'no_artifact', path: 'artifact' };
    detail = 'nothing to reopen';
  } else {
    const unpacked = unpackPublishArtifact(artifact);
    if (!statesEqual(foldEvents(unpacked.log), foldEvents(log))) {
      refusal = { rule: 'reopen_mismatch', path: 'artifact' };
      detail = 'the unpacked log folds to a different state';
    } else {
      detail = `${unpacked.log.trim() === '' ? 0 : unpacked.log.trim().split('\n').length} events`;
    }
  }
  steps.push(step('reopen', refusal, detail));

  const finalLog = canonicalizeLog(engine.events());
  try {
    await input.store.write(finalLog);
  } catch {
    // A rejected store write is a named refusal, never an unhandled throw
    // (sweep 7 FINDING 1): the in-memory log stays authoritative, the store
    // keeps its last settled snapshot, and the report carries the name.
    steps.push(step('persist', { rule: 'persist_failed', path: 'log' }, 'the store rejected the write; the log stays in memory'));
  }
  engine.free();
  return { steps, log: finalLog, artifact };
}
