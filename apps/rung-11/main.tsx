//! apps/rung-11/main.tsx — the rung-11 demo shell (openspec/changes/rung-11,
//! proposal "What it is"). One page: the bad-color proposal journals as ONE
//! golem gesture, the review names the violation as a typed rule + path with
//! an offered fix, the accept verdict journals the fix as a second golem
//! gesture, and the exchange — what was proposed, named, offered, decided —
//! reads back from the log alone. Every refusal renders by name and the
//! page never throws. The visual verdict stays the user's (Face Law).

import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initWasm, foldEvents, LogEngine } from '../../ts/canvas/binding.ts';
import { buildProposalDocument, BAD_COLOR_OP } from './document.ts';
import { reviewProposal, acceptFix } from './review.ts';
import { tokenFixFor } from './suite.ts';

function App(): React.ReactElement {
  const [state, setState] = useState<readonly string[]>([]);
  const [exchange, setExchange] = useState<string>('');
  const [refusal, setRefusal] = useState<string | null>(null);

  const engine = useMemo(() => new LogEngine(), []);

  useEffect(() => {
    let active = true;
    void (async () => {
      await initWasm();
      buildProposalDocument(engine, 1);
      if (!active) return;
      const review = reviewProposal(foldEvents(engine.events()), BAD_COLOR_OP);
      setState(
        review.refusal === null
          ? review.findings.map((f) => `${f.rule} @ ${f.path} (${f.severity})`)
          : [`review refused: ${review.refusal.rule}`],
      );
      setExchange(engine.events());
    })();
    return () => {
      active = false;
    };
  }, [engine]);

  async function accept(): Promise<void> {
    await initWasm();
    const current = foldEvents(engine.events());
    const fix = tokenFixFor(current, 'panel', 'color');
    if (fix === null) {
      setRefusal('no fix offered for the color violation');
      return;
    }
    const finding = {
      rule: 'token_color',
      path: 'panel',
      severity: 'error',
      fix,
    };
    const verdict = acceptFix(engine, 2, finding, true);
    if (verdict.refusal !== null) {
      setRefusal(`${verdict.refusal.path}: ${verdict.refusal.rule} — zero bytes`);
      return;
    }
    setRefusal(null);
    const log = engine.events();
    setExchange(log);
    setState(['accepted: the fix journals w:golem and the panel color is gone']);
  }

  async function refuse(): Promise<void> {
    await initWasm();
    const verdict = acceptFix(engine, 3, {
      rule: 'token_color',
      path: 'panel',
      severity: 'error',
      fix: tokenFixFor(foldEvents(engine.events()), 'panel', 'color'),
    }, false);
    setRefusal(verdict.refusal === null ? 'verdict refused: zero bytes journaled' : `${verdict.refusal.rule} — zero bytes`);
  }

  return (
    <main>
      <p className="caption">
        rung 11 — the generated review: the bad-color proposal is reviewed by the
        design-token suite, every violation named as a typed rule + path, the offered
        fix accepted or refused through the same grammar gate, the whole exchange
        readable from the log alone.
      </p>
      <div className="panel">
        {state.length === 0 && <p className="status">reviewing…</p>}
        {state.map((line) => (
          <div className="finding" key={line}>
            <span className="rule">{line}</span>
          </div>
        ))}
        <div className="toolbar">
          <button type="button" onClick={() => void accept()}>
            Accept the offered fix
          </button>
          <button type="button" onClick={() => void refuse()}>
            Refuse the review
          </button>
        </div>
        {refusal !== null && <p className="refusal">{refusal}</p>}
      </div>
      <p className="caption">the exchange, from the log alone (two gestures: proposed, decided):</p>
      <pre className="exchange" data-exchange="">
        {exchange}
      </pre>
      <p className="caption mono">NOT PROVEN: the visual verdict — the page is judged by the user.</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
