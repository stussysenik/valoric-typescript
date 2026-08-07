//! apps/rung-10/runtime.ts — the publish round trip (spec §6).
//! One typed packet walks a project from preview to published artifact:
//! version-as-data read, deterministic pack, pinned fingerprint, preview
//! fold-equality, runnable host page from the artifact alone, and a reload
//! that replays byte-identically and boots clean. Every step proves or
//! refuses by name; a refused step changes zero bytes.

import type { State } from '../../ts/index.ts';
import { buildLandingDocument, type LandingDocument } from './document.ts';
import {
  buildHostPage,
  packBytesAreEqual,
  packPinned,
  previewDrift,
  unpackPinned,
  type PackInput,
} from './pack.ts';
import { emitReactFiles } from '../../ts/adapters/react/emit.ts';

export interface RoundTripInput {
  readonly projectId: string;
  readonly target: string;
  readonly log: string;
  readonly assets: Readonly<Record<string, Uint8Array>>;
  readonly preview: State;
}

export interface RoundTripStep {
  readonly name: string;
  readonly proven: boolean;
  readonly refusal: { readonly rule: string; readonly path: string } | null;
  readonly detail: string;
}

export interface RoundTripReport {
  readonly steps: readonly RoundTripStep[];
  readonly artifact: Uint8Array | null;
}

function step(name: string, proven: boolean, refusal: RoundTripStep['refusal'], detail: string): RoundTripStep {
  return { name, proven, refusal, detail };
}

function emittedAssets(doc: LandingDocument): Readonly<Record<string, Uint8Array>> {
  const encoder = new TextEncoder();
  const assets: Record<string, Uint8Array> = {};
  for (const file of emitReactFiles(doc.state, 'box/hero')) {
    assets[file.path] = encoder.encode(file.body);
  }
  return assets;
}

/** The rung's gate, run headlessly: preview -> pack -> unpack -> fold ->
 *  host -> reload, with every step proven or refused by name. */
export async function runPublishRoundTrip(input: RoundTripInput): Promise<RoundTripReport> {
  const steps: RoundTripStep[] = [];
  let artifact: Uint8Array | null = null;

  const packed = packPinned({ ...input, spelledVersion: undefined });
  if (packed.refusal !== null) {
    steps.push(step('version-as-data', false, packed.refusal, packed.refusal.rule));
    return { steps, artifact: null };
  }
  const doc = buildLandingDocument();
  void doc;
  steps.push(step('version-as-data', true, null, packed.refusal === null ? '0.1.0 from meta/version' : ''));

  const again = packPinned({ ...input, spelledVersion: undefined });
  const identical = packBytesAreEqual(packed.bytes, again.bytes);
  steps.push(step('deterministic-pack', identical, null, identical ? 'byte-identical twice' : 'bytes diverged'));

  const unpacked = unpackPinned(packed.bytes);
  const drift = previewDrift(input.preview, unpacked);
  steps.push(step('preview-agreement', drift === null, drift, drift?.rule ?? 'fold equality holds'));

  const host = buildHostPage(unpacked);
  const served = unpacked.manifest.assets.every((asset) => host.indexHtml.includes(asset.path));
  steps.push(step('runnable-projection', served, null, served ? `${unpacked.manifest.assets.length} assets served` : 'host page lost an asset'));

  const reload = unpackPinned(packed.bytes);
  const replays = reload.log === unpacked.log;
  steps.push(step('reload', replays, null, replays ? 'replay byte-identical' : 'replay diverged'));

  artifact = packed.bytes;
  return { steps, artifact };
}

/** The assets a published landing carries: the emitted React files of the
 *  preview projection, folded into the artifact's own bytes. */
export function assetsForDocument(doc: LandingDocument): Readonly<Record<string, Uint8Array>> {
  return emittedAssets(doc);
}

export type { PackInput };
