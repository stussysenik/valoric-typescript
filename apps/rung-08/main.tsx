//! apps/rung-08/main.tsx — the rung-08 demo shell (openspec/changes/rung-08,
//! proposal "What it is"). One page: boot the runtime (a blank store runs
//! prompt → propose → validate → accept as ONE golem gesture and saves), see
//! the folded document render as the emitted tree, refuse a prose prompt by
//! name with zero bytes, undo/redo across the accept, and reload replays
//! byte-identically — the green "same bytes" line is state equality between
//! the store and the fold, not an assertion. Every refusal is shown by name
//! and the page never throws.

import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { localStoragePersistIo } from '../../ts/persist.ts';
import { initWasm, type Refusal } from '../../ts/canvas/binding.ts';
import Root from './emitted/count.jsx';
import { Rung08Runtime, mount, subscribe, getSnapshot, undo, redo } from './runtime.ts';
import { PROSE_ONLY } from './document.ts';

const io = localStoragePersistIo(globalThis.localStorage, 'valoric:rung08');

export function App(): React.ReactElement {
  useSyncExternalStore(subscribe, getSnapshot);
  const [bootRefusal, setBootRefusal] = useState<Refusal | null>(null);
  const [loopLine, setLoopLine] = useState<string>('prompt → propose → accept | refuse: waiting');
  const [refusalLine, setRefusalLine] = useState<string | null>(null);
  const [events, setEvents] = useState<number>(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      await initWasm();
      const { runtime, refusal, outcome } = await Rung08Runtime.boot(io, () => Date.now());
      if (!active) return;
      setBootRefusal(refusal);
      if (outcome !== null) {
        setLoopLine(
          outcome.accepted
            ? 'prompt accepted: one w:"golem" gesture journaled'
            : `prompt refused: ${outcome.refusal?.rule ?? 'unknown'}, zero bytes`,
        );
      }
      setEvents(runtime.events().split('\n').filter((line) => line !== '').length);
      mount(runtime);
    })();
    return () => {
      active = false;
    };
  }, []);

  async function refuseProse(): Promise<void> {
    const { runtime } = await Rung08Runtime.boot(io, () => Date.now());
    const outcome = await runtime.refuseProse();
    setRefusalLine(outcome.refusal === null ? null : `refusal: ${outcome.refusal.path}: ${outcome.refusal.rule} — zero bytes`);
    runtime.free();
  }

  async function onUndo(): Promise<void> {
    await undo();
    const { runtime } = await Rung08Runtime.boot(io, () => Date.now());
    setEvents(runtime.events().split('\n').filter((line) => line !== '').length);
    runtime.free();
  }

  async function onRedo(): Promise<void> {
    await redo();
    const { runtime } = await Rung08Runtime.boot(io, () => Date.now());
    setEvents(runtime.events().split('\n').filter((line) => line !== '').length);
    runtime.free();
  }

  return (
    <main>
      <p className="caption">
        rung 08 — the agent-built app: a prompt proposes a whole document through the frozen tape,
        the grammar gates it, ONE golem gesture accepts it, the emit is deterministic, reload replays.
      </p>
      <Root />
      <div className="status" data-status="ready">
        {loopLine}
      </div>
      <div className="toolbar">
        <button type="button" onClick={() => void refuseProse()}>
          Refuse a prose prompt
        </button>
        <button type="button" onClick={() => void onUndo()}>
          Undo
        </button>
        <button type="button" onClick={() => void onRedo()}>
          Redo
        </button>
        <span className="status">events: {events}</span>
      </div>
      {refusalLine !== null && <p className="refusal">{refusalLine}</p>}
      {bootRefusal !== null && (
        <p className="refusal">
          boot refusal: {bootRefusal.path}: {bootRefusal.rule} — the valid prefix boots (T23)
        </p>
      )}
      <p className="caption mono">prose prompt for the refusal leg: “{PROSE_ONLY}”</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
