//! apps/launch-demo/main.tsx — the media workbench demo shell (media-factory
//! 3.1). One page: run the generated-project round trip (brief → generate →
//! inspect → edit → review → publish → reopen), watch the media stage rail
//! prove or refuse by name, read the journey's own log as a version DAG (one
//! row per coalesced op, the head marked, prior heads foldable via the same
//! read the gate tests), see the publish/reopen line, and read the destination
//! stages — ingest, editorial, graphics, audio, review, playout, archive,
//! rights, quality control — each named NOT PROVEN, never simulated. Every
//! read is a read of the report the gate tests — the page holds no second
//! model of the document. The visual verdict is the user's (Face Law); the
//! mechanical claims are the gate's.

import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initWasm } from '../../ts/canvas/binding.ts';
import { FROZEN_PROMPTS } from '../../ts/golem/index.ts';
import { memoryPersistIo } from '../../ts/persist.ts';
import { runMediaRoundTrip, type MediaRoundTripReport } from '../media-factory/roundtrip.ts';
import { DESTINATION_STAGES } from '../media-factory/stages.ts';
import type { BranchRow } from './runtime.ts';

const TAPE = FROZEN_PROMPTS.slice(0, 3);

function ticker(): () => number {
  let t = 1;
  return () => (t += 1);
}

function shortVersion(v: string): string {
  return v.slice(0, 10);
}

function Check({ label, ok }: { label: string; ok: boolean }): React.JSX.Element {
  return (
    <div className="check">
      {ok ? <span className="ok">PROVED</span> : <span className="no">NOT PROVEN</span>} {label}
    </div>
  );
}

function StateRow({ version, row, report }: { version: BranchRow; row: number; report: MediaRoundTripReport }): React.JSX.Element {
  const [state, setState] = useState<string | null>(null);
  const current = report.checkpoint.head?.[0] === version[0];
  return (
    <li className={current ? 'current' : undefined}>
      <span>
        <span className="marker">{current ? 'HEAD ' : ''}</span>
        <span className="op">{version[2]}</span>
      </span>
      <span className="v">{shortVersion(version[0])}</span>
      <span>
        <button
          type="button"
          data-state-at={row}
          onClick={() => setState(JSON.stringify(report.checkpoint.stateAt(version[0]), null, 0))}
        >
          fold state at
        </button>
        {state !== null && <span className="v"> {state.slice(0, 60)}</span>}
      </span>
    </li>
  );
}

function StageRail({ report }: { report: MediaRoundTripReport }): React.JSX.Element {
  return (
    <section className="stage-rail">
      <h2>Workbench — stage rail</h2>
      <ul className="stages">
        {report.stages.map((row) => (
          <li key={row.stage}>
            <span className="name">{row.stage}</span>
            <span className={`state ${row.status}`}>
              {row.status === 'proven' ? 'PROVEN' : row.refusal?.rule ?? 'refused'}
            </span>
            <span className="detail">{row.detail}</span>
          </li>
        ))}
      </ul>
      <h3>Destination stages</h3>
      <ul className="destinations">
        {DESTINATION_STAGES.map((destination) => (
          <li key={destination.stage}>
            <span className="name">{destination.stage}</span>
            <span className="state not-built">{destination.status}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function App(): React.JSX.Element {
  const [prompt, setPrompt] = useState(TAPE[0] ?? '');
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<MediaRoundTripReport | null>(null);

  useEffect(() => {
    void initWasm();
  }, []);

  async function run(): Promise<void> {
    setRunning(true);
    setReport(null);
    try {
      const result = await runMediaRoundTrip({
        projectId: 'demo',
        brief: prompt,
        target: 'react',
        store: memoryPersistIo(),
        clock: ticker(),
      });
      setReport(result);
    } finally {
      setRunning(false);
    }
  }

  return (
    <main>
      <section>
        <h2>Brief</h2>
        <div className="tape">
          {TAPE.map((t) => (
            <button key={t} type="button" onClick={() => setPrompt(t)}>
              {t}
            </button>
          ))}
        </div>
        <div className="prompt-row">
          <input name="prompt" type="text" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          <button className="run" type="button" onClick={() => void run()} disabled={running}>
            {running ? 'running…' : 'run'}
          </button>
        </div>
        {report !== null && report.refusal !== null && (
          <p className="refusal" data-refusal={report.refusal.rule}>
            refused: {report.refusal.rule} at {report.refusal.path}
          </p>
        )}
      </section>

      {report !== null && (
        <>
          <StageRail report={report} />

          <section>
            <h2>Journey</h2>
            <ol className="steps">
              {report.checkpoint.steps.map((s) => (
                <li key={s.name}>
                  <span className="name">{s.name}</span>
                  <span className={`state ${s.proven ? 'proven' : 'refused'}`}>
                    {s.proven ? 'PROVEN' : s.refusal?.rule ?? 'refused'}
                  </span>
                  <span className="detail">{s.detail}</span>
                </li>
              ))}
            </ol>
          </section>

          <section>
            <h2>History — the journey's log as a version DAG</h2>
            <ul className="branch">
              {report.checkpoint.branch.map((row, i) => (
                <StateRow key={row[0]} version={row} row={i} report={report} />
              ))}
              {report.checkpoint.branch.length === 0 && <li>no history — the log is empty</li>}
            </ul>
          </section>

          <section>
            <h2>Checkpoint checks</h2>
            <div className="checks">
              <Check label="every version folds to its log prefix" ok={report.checkpoint.everyVersionFoldsToItsPrefix} />
              <Check label="head folds to the full log" ok={report.checkpoint.headFoldsToLog} />
              <Check label="state_at reads never move the DAG" ok={report.checkpoint.readsDidNotMoveHead} />
              <Check label="undo restores the prior head" ok={report.checkpoint.undoRestoresPriorHead} />
              <Check label="redo restores the head" ok={report.checkpoint.redoRestoresHead} />
              <Check label="publish is byte-deterministic" ok={report.checkpoint.publishDeterministic} />
              <Check label="reopen folds to the same state" ok={report.checkpoint.reopenFolds} />
            </div>
            <p className="publish-line">
              artifact: {report.artifact?.byteLength ?? 0} bytes ·{' '}
              {report.checkpoint.reopenFolds ? <span className="reopen-ok">reopened: same document</span> : 'reopen mismatch'}
            </p>
          </section>

          <details>
            <summary>the canonical log</summary>
            <pre>{report.log}</pre>
          </details>
        </>
      )}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
