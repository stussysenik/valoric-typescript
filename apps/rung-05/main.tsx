//! apps/rung-05/main.tsx — the emitted app's shell (openspec/changes/rung-05,
//! spec §5). Boots the resource runtime from localStorage, mounts it, and
//! subscribes the React tree to the runtime's store protocol via
//! useSyncExternalStore — rows and status are reads of the runtime, never a
//! UI-local shadow list. A refresh is a manual act: with no provider contact
//! it refuses named (`rung05_fetch_failed`), zero bytes, last rows render.
//! The emitted tree (emitted/rung05.jsx) is the document; the shell only
//! adds the boot, the mount, the refresh affordance, and the boot-refusal
//! notice.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { localStoragePersistIo } from '../../ts/persist.ts';
import { initWasm, type Refusal } from '../../ts/canvas/binding.ts';
import { localResourceAdapter, type ResourceSnapshot } from '../../ts/resource.ts';
import { LIST_SCHEMA, RESOURCE_ID } from './document.ts';
import Root from './emitted/rung05.jsx';
import {
  Rung05Runtime,
  mount,
  subscribe,
  getRowsSnapshot,
  getStatusSnapshot,
  refresh,
} from './runtime.ts';

const io = localStoragePersistIo(globalThis.localStorage, 'valoric:rung05');
const seam = localResourceAdapter(globalThis.localStorage, RESOURCE_ID, LIST_SCHEMA);

/** The demo provider: a real HTTP fetch of the app's own data file. Served
 *  beside the bundle, the refresh adopts its rows; not served (offline), the
 *  fetch fails and the act refuses named with zero bytes. */
async function fetchRows(): Promise<ResourceSnapshot> {
  const response = await fetch('data.json');
  if (!response.ok) throw new Error('fetch failed');
  return (await response.json()) as ResourceSnapshot;
}

export function App(): React.ReactElement {
  const rows = useSyncExternalStore(subscribe, getRowsSnapshot);
  const status = useSyncExternalStore(subscribe, getStatusSnapshot);
  const [bootRefusal, setBootRefusal] = useState<Refusal | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      await initWasm();
      const { runtime, refusal } = await Rung05Runtime.boot(io, seam, fetchRows, () => Date.now());
      if (!active) return;
      setBootRefusal(refusal);
      mount(runtime);
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <p className="caption">
        rung 05 — the data-backed list: rows are resource data, offline by default,
        a failed refresh refuses named with zero bytes, a reload replays byte-identically.
      </p>
      <Root />
      <div className="status" data-status={status}>
        status: {status}
      </div>
      <table>
        <thead>
          <tr>
            <th>name</th>
            <th>count</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={String(row.name)} data-path={`rung05/list/${String(row.name)}`}>
              <td>{String(row.name)}</td>
              <td>{Number(row.count)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="toolbar">
        <button type="button" onClick={() => void refresh()}>
          Refresh
        </button>
        <span className="status">rows: {rows.length}</span>
      </div>
      {bootRefusal !== null && (
        <p className="refusal">
          boot refusal: {bootRefusal.path}: {bootRefusal.rule}
        </p>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
