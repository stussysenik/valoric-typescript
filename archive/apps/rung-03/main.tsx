//! The rung-03 host: the hero document mounted live. Play advances the clock
//! through the runtime; a playhead drag journals the same gated clock writes;
//! the box position is the core's evalAt at the same clock — the app holds no
//! document logic, UI = f(state). The DOM carries the document's projection
//! (data-path, data-motion) exactly as the emitter spells it.

import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { initWasm, LogEngine, HistoryEngine } from '../../ts/canvas/binding.ts';
import { replayLog, rebuildDag } from '../../ts/persist.ts';
import { HERO_MOTION, HERO_NODE, heroEvents } from './document.ts';
import { clockAt, frameReadback, heroTimeline, seek, tickTo, undoOne } from './runtime.ts';

interface Engines {
  readonly log: LogEngine;
  readonly hist: HistoryEngine;
}

const SETTLE = HERO_MOTION.at + HERO_MOTION.duration;
const PX_PER_MS = 0.4;

function App(): JSX.Element {
  const [engines, setEngines] = useState<Engines | null>(null);
  const [clock, setClock] = useState(0);
  const [eased, setEased] = useState(HERO_MOTION.start);
  const [playing, setPlaying] = useState(false);
  const [bootRefusal, setBootRefusal] = useState<string | null>(null);
  const dragRef = useRef(false);
  const clockRef = useRef(0);
  const rulerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await initWasm();
      if (cancelled) return;
      const log = new LogEngine();
      replayLog(heroEvents(), log);
      const hist = new HistoryEngine();
      const refusal = rebuildDag(log, hist);
      if (refusal !== null) {
        setBootRefusal(`${refusal.path}: ${refusal.rule}`);
        log.free();
        hist.free();
        return;
      }
      setEngines({ log, hist });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const refresh = useCallback((eng: Engines): void => {
    const c = clockAt(eng.hist.state());
    clockRef.current = c;
    setClock(c);
    setEased(frameReadback(eng.hist.state(), c));
  }, []);

  useEffect(() => {
    if (!playing || engines === null) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number): void => {
      const next = Math.min(SETTLE, clockRef.current + (now - last));
      last = now;
      const refusal = tickTo(engines.log, engines.hist, next);
      if (refusal !== null) {
        setPlaying(false);
        return;
      }
      refresh(engines);
      if (next >= SETTLE) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, engines, refresh]);

  const scrub = (clientX: number, eng: Engines): void => {
    const ruler = rulerRef.current;
    if (ruler === null) return;
    const rect = ruler.getBoundingClientRect();
    const ms = Math.max(0, Math.round((clientX - rect.left) / PX_PER_MS));
    if (seek(eng.log, eng.hist, ms) === null) refresh(eng);
  };

  if (bootRefusal !== null) {
    return (
      <div className="boot-refusal">
        <h1>rung-03 — refused boot</h1>
        <p>
          {bootRefusal} — zero bytes changed, the document still opens (T23).
        </p>
      </div>
    );
  }

  const motion = engines === null ? null : heroTimeline(engines.hist.state())[0] ?? null;
  const track = motion ?? { at: HERO_MOTION.at, duration: HERO_MOTION.duration, curve: 'ease-in-out' };

  return (
    <main className="rung03">
      <header className="bar">
        <span className="brand">rung-03 · animated hero</span>
        <button
          className="btn"
          disabled={engines === null}
          onClick={() => setPlaying((p) => !p)}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          className="btn"
          disabled={engines === null}
          onClick={() => {
            if (engines === null) return;
            undoOne(engines.log, engines.hist);
            refresh(engines);
          }}
        >
          Undo
        </button>
        <span className="clock-readout">{clock} ms</span>
        <span className="clock-readout">eased {eased} px</span>
      </header>
      <section className="stage">
        <div
          className="hero"
          data-path={HERO_NODE}
          data-motion={`start:${HERO_MOTION.start},end:${HERO_MOTION.end},duration:${HERO_MOTION.duration}`}
          style={{ left: eased, top: HERO_MOTION.start + 80 }}
        />
      </section>
      <section className="timeline">
        <div
          className="ruler"
          ref={rulerRef}
          onPointerDown={(e) => {
            if (engines === null) return;
            setPlaying(false);
            dragRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            scrub(e.clientX, engines);
          }}
          onPointerMove={(e) => {
            if (dragRef.current && engines !== null) scrub(e.clientX, engines);
          }}
          onPointerUp={() => {
            dragRef.current = false;
          }}
          onPointerCancel={() => {
            dragRef.current = false;
          }}
        >
          <div className="track-range" style={{ left: track.at * PX_PER_MS, width: track.duration * PX_PER_MS }} />
          <div className="playhead" style={{ left: clock * PX_PER_MS }} />
        </div>
        <div className="ticks">
          {Array.from({ length: Math.floor(1000 / 100) + 1 }, (_, i) => i * 100).map((t) => (
            <span key={t} className={t % 500 === 0 ? 'tick major' : 'tick'} style={{ left: t * PX_PER_MS }}>
              {t % 500 === 0 ? `${t}` : ''}
            </span>
          ))}
        </div>
      </section>
    </main>
  );
}

const root = document.getElementById('root');
if (root !== null) {
  createRoot(root).render(<App />);
}
