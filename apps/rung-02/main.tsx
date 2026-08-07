//! apps/rung-02/main.tsx — the emitted app's shell. Boots the runtime from
//! localStorage (a blank store builds the counter-card document), mounts it,
//! and subscribes the React tree to the runtime's folded snapshot via
//! useSyncExternalStore — the UI is a pure function of fold(events), never a
//! shadow document. The card itself is the emitted tree; the shell only adds
//! the mount, the undo affordance, and the boot-refusal notice.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { localStoragePersistIo } from '../../ts/persist.ts';
import { initWasm, type Refusal } from '../../ts/canvas/binding.ts';
import Root from './emitted/rung02.jsx';
import { Rung02Runtime, mount, subscribe, getSnapshot, undo } from './runtime.ts';

const io = localStoragePersistIo(globalThis.localStorage, 'valoric:rung02');

export function App(): React.ReactElement {
  useSyncExternalStore(subscribe, getSnapshot);
  const [bootRefusal, setBootRefusal] = useState<Refusal | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      await initWasm();
      const { runtime, refusal } = await Rung02Runtime.boot(io, () => Date.now());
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
        rung 02 — the wire verb: a click journals one event on the same document. Reload replays it.
      </p>
      <Root />
      <div className="toolbar">
        <button type="button" onClick={() => void undo()}>
          Undo
        </button>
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
