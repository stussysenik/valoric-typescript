//! apps/rung-07/main.tsx — the rung's host app (openspec/changes/rung-07,
//! task 4.x). Two isolated device panels in one served app: each device owns
//! its local log (its own localStorage key), edits through the closed seams
//! (wire value / point position), and syncs manually (T20) against a live
//! valoricd at the relay base URL. After the convergence sequence both panels
//! fold the same canonical log to the same state — the demo holds no second
//! document model, the panel reads are `fold(log)` reads. The mechanical
//! claims are the gate's (test-rung-07.ts); the visual verdict is the user's
//! (Face Law — this page is served and probed, never self-certified).

import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initWasm } from '../../ts/canvas/binding.ts';
import { fetchCall } from '../../ts/relay.ts';
import { localStoragePersistIo, type PersistIo } from '../../ts/persist.ts';
import { Rung07Runtime } from './runtime.ts';

function ticker(): () => number {
  let t = 0;
  return () => (t += 1);
}

function panelIo(key: string): PersistIo {
  return localStoragePersistIo(globalThis.localStorage, key);
}

interface PanelState {
  readonly wire: number;
  readonly point: Readonly<{ x: number; y: number }> | null;
  readonly status: string;
  readonly fingerprint: string;
}

function readPanel(runtime: Rung07Runtime): PanelState {
  const state = runtime.read();
  return {
    wire: state['rung07/value']?.['value'] ?? 0,
    point: state['rung07/point'] ? { x: state['rung07/point']!['x'] ?? 0, y: state['rung07/point']!['y'] ?? 0 } : null,
    status: runtime.events().length > 0 ? 'journaled' : 'idle',
    fingerprint: runtime.events().split('\n').filter((l) => l !== '').length.toString(),
  };
}

function DevicePanel({
  name,
  ioKey,
  relayUrl,
}: {
  name: string;
  ioKey: string;
  relayUrl: string;
}): React.JSX.Element {
  const [runtime, setRuntime] = useState<Rung07Runtime | null>(null);
  const [wire, setWire] = useState('7');
  const [x, setX] = useState('3');
  const [y, setY] = useState('4');
  const [status, setStatus] = useState('booting…');
  const [snap, setSnap] = useState<PanelState | null>(null);

  useEffect(() => {
    void initWasm().then(async () => {
      const boot = await Rung07Runtime.boot(panelIo(ioKey), fetchCall(relayUrl), 'demo', ticker());
      setRuntime(boot.runtime);
      setStatus(boot.refusal === null ? 'booted' : `refused: ${boot.refusal.rule}`);
      return setSnap(readPanel(boot.runtime));
    });
  }, [ioKey, relayUrl]);

  function refresh(): void {
    if (runtime === null) return;
    setSnap(readPanel(runtime));
    setStatus('journaled');
  }

  async function wireEdit(): Promise<void> {
    if (runtime === null) return;
    const refusal = runtime.wireValue(Number(wire));
    setStatus(refusal === null ? 'wire journaled' : `refused: ${refusal.rule}`);
    setSnap(readPanel(runtime));
    // A rejected save is named, never silent (sweep 7 FINDING 1): the
    // gesture is in the in-memory log and the next settle point retries.
    const persistRefusal = runtime.persistRefusal();
    if (persistRefusal !== null) setStatus(`wire journaled — ${persistRefusal.rule} (store held, retry on next edit)`);
  }

  async function pointEdit(): Promise<void> {
    if (runtime === null) return;
    const refusal = runtime.pointPosition(Number(x), Number(y));
    setStatus(refusal === null ? 'point journaled' : `refused: ${refusal.rule}`);
    setSnap(readPanel(runtime));
    const persistRefusal = runtime.persistRefusal();
    if (persistRefusal !== null) setStatus(`point journaled — ${persistRefusal.rule} (store held, retry on next edit)`);
  }

  async function sync(): Promise<void> {
    if (runtime === null) return;
    const refusal = await runtime.sync();
    setStatus(refusal === null ? 'synced — converged' : `refused: ${refusal.rule}`);
    setSnap(readPanel(runtime));
  }

  return (
    <section className="panel" data-device={name}>
      <h2>device {name}</h2>
      <div className="field">
        <label>wire value</label>
        <input aria-label={`${name} wire value`} type="number" value={wire} onChange={(e) => setWire(e.target.value)} />
        <button type="button" onClick={() => void wireEdit()}>wire</button>
      </div>
      <div className="field">
        <label>point x, y</label>
        <input aria-label={`${name} point x`} type="number" value={x} onChange={(e) => setX(e.target.value)} />
        <input aria-label={`${name} point y`} type="number" value={y} onChange={(e) => setY(e.target.value)} />
        <button type="button" onClick={() => void pointEdit()}>point</button>
      </div>
      <div className="actions">
        <button type="button" onClick={() => void sync()}>sync</button>
        <button type="button" onClick={refresh}>refresh read</button>
      </div>
      <div className="status">
        {status.startsWith('refused') ? <span className="refused">{status}</span> : status}
      </div>
      {snap !== null && (
        <div className="readout">
          <div className="row"><span className="k">wire value</span><span>{snap.wire}</span></div>
          <div className="row">
            <span className="k">point</span>
            <span>{snap.point === null ? '—' : `${snap.point.x}, ${snap.point.y}`}</span>
          </div>
          <div className="row"><span className="k">events in log</span><span>{snap.fingerprint}</span></div>
        </div>
      )}
    </section>
  );
}

function App(): React.JSX.Element {
  return (
    <main>
      <h1>rung 07 — two-device convergence</h1>
      <p className="lede">
        Two devices of one person edit one document offline; each syncs through the relay; both fold
        the same canonical log to the same state. Sync is a manual act (T20). A live valoricd must be
        running on 127.0.0.1:4640 for a sync to converge — without it, the sync refuses
        <code> relay_unreachable</code> by name and the device keeps editing.
      </p>
      <div className="panels">
        <DevicePanel name="A" ioKey="valoric:rung07:a" relayUrl="http://127.0.0.1:4640" />
        <DevicePanel name="B" ioKey="valoric:rung07:b" relayUrl="http://127.0.0.1:4640" />
      </div>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
