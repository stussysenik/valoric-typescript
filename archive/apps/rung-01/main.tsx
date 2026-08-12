//! apps/rung-01/main.tsx — the emitted app's shell. Static by design: rung 01
//! holds no interactivity (rung 02) and no motion (rung 03). The shell mounts
//! the emitted tree and shows the publish artifact's deterministic byte
//! count — the document packed and reopened is the rung's whole claim.

import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { initWasm, foldEvents } from '../../ts/canvas/binding.ts';
import { createPublishArtifact } from '../../ts/publish.ts';
import Root from './emitted/rung01.jsx';
import { buildLandingLog } from './document.ts';

export function App(): React.ReactElement {
  const [publishBytes, setPublishBytes] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      await initWasm();
      const log = buildLandingLog();
      const artifact = createPublishArtifact({
        projectId: 'rung-01',
        target: 'web',
        log,
        assets: { 'style.css': new Uint8Array() },
        preview: foldEvents(log),
      });
      const nodes = Object.keys(foldEvents(log)).length;
      if (!active) return;
      setPublishBytes(artifact.byteLength);
      document.title = `rung 01 — ${nodes} nodes, publish ${artifact.byteLength} bytes`;
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <p className="caption">
        rung 01 — one document, pointed, emitted, published, reopened. {publishBytes === null ? '…' : `${publishBytes} bytes, deterministic.`}
      </p>
      <Root />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
