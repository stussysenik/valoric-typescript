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

interface CheckoutState {
  readonly kind: 'idle' | 'loading' | 'refusal';
  readonly message?: string;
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

export function App(): React.ReactElement {
  useSyncExternalStore(subscribe, getSnapshot);
  const [prompt, setPrompt] = useState('');
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const [published, setPublished] = useState<Published | null>(null);
  const [reopened, setReopened] = useState<Reopened | null>(null);
  const [refusalLine, setRefusalLine] = useState<string | null>(null);
  const [firstSource, setFirstSource] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<CheckoutState>({ kind: 'idle' });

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

  async function startCheckout(): Promise<void> {
    setCheckout({ kind: 'loading' });
    try {
      const response = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      const payload: unknown = await response.json();
      if (!response.ok || typeof payload !== 'object' || payload === null || !('url' in payload) || typeof payload.url !== 'string') {
        const message = typeof payload === 'object' && payload !== null && 'message' in payload && typeof payload.message === 'string' ? payload.message : 'checkout_unavailable';
        setCheckout({ kind: 'refusal', message });
        return;
      }
      globalThis.location.assign(payload.url);
    } catch {
      setCheckout({ kind: 'refusal', message: 'checkout_request_failed' });
    }
  }

  const completed = report?.steps.filter((step) => step.proven).length ?? 0;
  return (
    <main className="factory-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark" aria-hidden="true" /> VALORIC <span className="brand-sub">MEDIA FACTORY</span></div>
        <div className="location">CHELSEA PIERS / STAGE 04 <span className="live-dot" /> LOCAL-FIRST</div>
         <div className="top-actions"><button className="utility" type="button" onClick={() => void startCheckout()} disabled={checkout.kind === 'loading'}>{checkout.kind === 'loading' ? 'OPENING CHECKOUT' : 'GET EARLY ACCESS'}</button><button className="utility" type="button" onClick={() => void run(prompt)} disabled={running || prompt === ''}>⌘ ↵ {running ? 'RUNNING' : 'RUN SESSION'}</button></div>
      </header>
      <div className="factory-grid">
        <aside className="source-rail" aria-label="Media manufacturing stages">
          <div className="rail-heading"><span>PIPELINE</span><span>01 / 09</span></div>
          {['Ingest', 'Editorial', 'Graphics', 'Audio', 'Review', 'Playout', 'Archive', 'Rights', 'QC'].map((stage, index) => (
            <div key={stage} className={`stage-item ${index === 1 ? 'active' : ''}`}>
              <span className="stage-index">0{index + 1}</span><span>{stage}</span><span className="stage-state">{index < 2 ? '●' : '—'}</span>
            </div>
          ))}
          <div className="rail-footer"><span className="signal" /> DOCUMENT ONLINE<br /><span className="mono">offline / replayable</span></div>
        </aside>
        <section className="workbench">
          <div className="workbench-head">
            <div><p className="eyebrow">PRODUCTION ROUND TRIP / WORKING DOCUMENT</p><h1>Hudson Signal / <em>Cut 01</em></h1></div>
            <div className="head-meta"><span>HEAD {published?.events ?? 0}</span><span>REV 0.4.2</span></div>
          </div>
           <div className="value-banner"><p className="eyebrow">THE PAID OUTCOME</p><strong>Turn one rough brief into a publishable, replayable interface.</strong><span>Early access includes the full prompt → edit → publish loop and a durable document you can reopen.</span><button type="button" onClick={() => void startCheckout()} disabled={checkout.kind === 'loading'}>{checkout.kind === 'loading' ? 'Opening…' : 'Reserve early access'}</button>{checkout.kind === 'refusal' && <p className="refusal">{checkout.message}</p>}</div>
           <div className="prompt-deck">
            <label htmlFor="prompt">CHAT → GENERATE <span>typed proposal boundary</span></label>
            <div className="prompt-row">
              <input id="prompt" type="text" name="prompt" value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="Describe the next cut, graphic, or delivery change…" />
              <button className="run" type="button" disabled={running || prompt === ''} onClick={() => void run(prompt)}>{running ? 'Working…' : 'Propose'}</button>
            </div>
            <div className="tape">{TAPE.map((tape) => <button key={tape} type="button" onClick={() => setPrompt(tape)}>{tape}</button>)}</div>
            {refusalLine !== null && <p className="refusal">{refusalLine}</p>}
          </div>
          <div className="preview-wrap"><div className="preview-label"><span>LIVE DOCUMENT / EDITORIAL VIEW</span><span>{report === null ? 'WAITING FOR SOURCE' : `${completed} / ${report.steps.length} CHECKS`}</span></div><Preview state={getSnapshot()} files={published === null ? null : published.files} /></div>
        </section>
        <aside className="inspector" aria-label="Document status">
          <div className="inspector-head"><span>DOCUMENT STATUS</span><span className="status-ok">● SYNCED</span></div>
          <div className="status-hero"><span>FOLD</span><strong>{report === null ? '—' : 'VALID'}</strong><small>canonical state / deterministic</small></div>
          <div className="status-list">
            {['Source asset', 'Editorial pass', 'Review packet', 'Delivery artifact'].map((label, index) => <div key={label} className="status-row"><span>{label}</span><b>{report !== null && (index < 3 || published !== null) ? 'READY' : 'QUEUED'}</b></div>)}
          </div>
          <div className="provenance"><p className="eyebrow">PROVENANCE</p><p>Every session is a typed event. No handoff. No hidden sync.</p><span className="mono">rust core → ts surface → replay</span></div>
          {published !== null && <div className="publish-card"><p className="eyebrow">DELIVERY</p><strong>{published.bytes} BYTES</strong><span>{published.events} events / {published.files.length} emitted files</span><span className={published.same ? 'status-ok' : 'refusal'}>{published.same ? 'REOPEN MATCHED HEAD' : 'REOPEN MISMATCH'}</span></div>}
        </aside>
      </div>
      <footer className="bottomline"><span><i className="signal" /> PROJECT DOCUMENT READY</span><span>CHAT → GENERATE → EDIT → REVIEW → PUBLISH → REOPEN</span><span className="mono">T34 / NOT PROVEN: visual quality</span></footer>
      {firstSource !== null && <details className="source-details"><summary>first emitted file</summary><pre>{firstSource}</pre></details>}
      {reopened !== null && !reopened.ok && <p className="refusal reopen-warning">reopened: document differs from the stored artifact</p>}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
