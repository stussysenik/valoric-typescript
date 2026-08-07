//! apps/launch/main.tsx — the launch-loop demo shell (openspec/changes/
//! launch-loop, spec §4). One page: pick a tape prompt or type one, run the
//! journey, watch the eight steps prove or refuse by name, see the fold render
//! as a data-path DOM, publish the artifact to localStorage, and reopen it on
//! reload — the green "same document" line is state equality between the store
//! and the artifact folds, not an assertion. The preview is a read of
//! fold(events); a click on a preview node journals w:"human" through the same
//! LogEngine the journey used. Every refusal is shown by name, zero bytes, and
//! the page never throws.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { runJourney } from '../../ts/launch.ts';
import { localStoragePersistIo, loadDocument } from '../../ts/persist.ts';
import { initWasm, foldEvents, type Refusal } from '../../ts/canvas/binding.ts';
import { unpackPublishArtifact } from '../../ts/publish.ts';
import { FROZEN_PROMPTS } from '../../ts/golem/index.ts';
import { LaunchRuntime, mount, subscribe, getSnapshot, setClickRefusal } from './runtime.ts';
import { Preview, type EmittedFile } from './preview.tsx';

type Report = Awaited<ReturnType<typeof runJourney>>;

const STORE_KEY = 'valoric:launch:doc';
const ARTIFACT_KEY = 'valoric:launch:artifact';
const TAPE = FROZEN_PROMPTS.slice(0, 3);

interface Published {
  readonly bytes: number;
  readonly files: readonly EmittedFile[];
  readonly same: boolean;
  readonly events: number;
}

interface Reopened {
  readonly ok: boolean;
  readonly events: number;
}

function eventCount(log: string): number {
  return log.split('\n').filter((line) => line !== '').length;
}

function statesEqual(a: string, b: string): boolean {
  return JSON.stringify(foldEvents(a)) === JSON.stringify(foldEvents(b));
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function refusalText(refusal: Refusal): string {
  return `refusal: ${refusal.path}: ${refusal.rule}`;
}

function stepState(step: Report['steps'][number]): { readonly text: string; readonly refused: boolean } {
  if (step.proven) return { text: 'PROVEN', refused: false };
  if (step.refusal !== null) return { text: step.refusal.rule, refused: true };
  return { text: 'NOT PROVEN', refused: true };
}

export function App(): React.ReactElement {
  useSyncExternalStore(subscribe, getSnapshot);
  const [prompt, setPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [published, setPublished] = useState<Published | null>(null);
  const [reopened, setReopened] = useState<Reopened | null>(null);
  const [refusalLine, setRefusalLine] = useState<string | null>(null);
  const [firstSource, setFirstSource] = useState<string | null>(null);

  useEffect(() => {
    setClickRefusal((refusal) => setRefusalLine(refusal === null ? null : refusalText(refusal)));
    let active = true;
    void (async () => {
      await initWasm();
      const store = localStoragePersistIo(globalThis.localStorage, STORE_KEY);
      const { runtime, refusal } = await LaunchRuntime.boot(store, () => Date.now());
      if (!active) return;
      if (refusal !== null) setRefusalLine(refusalText(refusal));
      mount(runtime);
      const raw = globalThis.localStorage.getItem(ARTIFACT_KEY);
      if (raw === null) return;
      try {
        const opened = unpackPublishArtifact(base64ToBytes(raw));
        const doc = await loadDocument(store);
        const ok = doc !== '' && statesEqual(opened.log, doc);
        setReopened({ ok, events: eventCount(opened.log) });
      } catch (err) {
        setRefusalLine(err instanceof Error ? `refusal: artifact: ${err.message}` : 'refusal: artifact: unknown');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function run(text: string): Promise<void> {
    if (running || text === '') return;
    setRunning(true);
    setRefusalLine(null);
    setReport(null);
    setPublished(null);
    setReopened(null);
    setFirstSource(null);
    try {
      const store = localStoragePersistIo(globalThis.localStorage, STORE_KEY);
      const result = await runJourney({
        projectId: 'launch-demo',
        source: { kind: 'prompt', text },
        target: 'react',
        store,
        clock: () => Date.now(),
      });
      const failed = result.steps.find((step) => step.refusal !== null);
      if (failed?.refusal !== undefined) setRefusalLine(refusalText(failed.refusal));
      const { runtime, refusal } = await LaunchRuntime.boot(store, () => Date.now());
      if (refusal !== null) setRefusalLine(refusalText(refusal));
      mount(runtime);
      if (result.artifact !== null) {
        const bytes = result.artifact;
        globalThis.localStorage.setItem(ARTIFACT_KEY, bytesToBase64(bytes));
        const opened = unpackPublishArtifact(bytes);
        const files = opened.manifest.assets.map((asset) => ({ path: asset.path, size: asset.size }));
        const first = Object.entries(opened.assets).toSorted(([a], [b]) => a.localeCompare(b))[0];
        if (first !== undefined) setFirstSource(new TextDecoder().decode(first[1]));
        setPublished({ bytes: bytes.byteLength, files, same: statesEqual(opened.log, result.log), events: eventCount(result.log) });
      }
      setReport(result);
    } catch (err) {
      setRefusalLine(err instanceof Error ? `refusal: unexpected: ${err.message}` : 'refusal: unexpected');
    } finally {
      setRunning(false);
    }
  }

  return (
    <main>
      <section>
        <h2>Prompt</h2>
        <div className="tape">
          {TAPE.map((tape) => (
            <button key={tape} type="button" onClick={() => setPrompt(tape)}>
              {tape}
            </button>
          ))}
        </div>
        <div className="prompt-row">
          <input
            type="text"
            name="prompt"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="or type any prompt…"
          />
          <button className="run" type="button" disabled={running || prompt === ''} onClick={() => void run(prompt)}>
            {running ? 'Running…' : 'Run'}
          </button>
        </div>
        {refusalLine !== null && <p className="refusal">{refusalLine}</p>}
      </section>

      <section>
        <h2>Steps</h2>
        {report === null && <p style={{ margin: 0, fontSize: 12, color: '#8a8a84' }}>no journey run yet</p>}
        {report !== null && (
          <ul className="steps">
            {report.steps.map((step, index) => {
              const state = stepState(step);
              return (
                <li key={`${step.name}-${index}`}>
                  <span className="name">{step.name}</span>
                  <span className={state.refused ? 'state refused' : 'state proven'}>{state.text}</span>
                  <span className="detail">{step.detail}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2>Preview</h2>
        <Preview state={getSnapshot()} files={published === null ? null : published.files} />
        {firstSource !== null && (
          <details>
            <summary>first emitted file</summary>
            <pre>{firstSource}</pre>
          </details>
        )}
      </section>

      <section>
        <h2>Publish</h2>
        {published === null && <p style={{ margin: 0, fontSize: 12, color: '#8a8a84' }}>nothing published yet</p>}
        {published !== null && (
          <div>
            <p className="publish-line">artifact: {published.bytes} bytes, {published.events} events — stored in localStorage</p>
            <p className="publish-line">emitted {published.files.length} files ({published.files.reduce((total, file) => total + file.size, 0)} bytes)</p>
            {published.same && <p className="reopen-ok">publish → reopen: same document</p>}
            {!published.same && <p className="refusal">refusal: publish → reopen state mismatch</p>}
          </div>
        )}
      </section>

      <section>
        <h2>Reopen</h2>
        {reopened === null && <p style={{ margin: 0, fontSize: 12, color: '#8a8a84' }}>reload with a stored artifact to reopen</p>}
        {reopened !== null && reopened.ok && <p className="reopen-ok">reopened: same document — {reopened.events} events</p>}
        {reopened !== null && !reopened.ok && <p className="refusal">reopened: document differs from the stored artifact</p>}
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
