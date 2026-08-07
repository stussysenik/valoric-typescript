//! apps/rung-06/main.tsx — the rung's react host app. The emitted react tree
//! is a pure projection of the folded document (no wasm, no fold, no runtime
//! module — the bytes are the document's rendering), so the shell holds no
//! document state and boots nothing: it mounts the emitted root and names the
//! rung. The svelte and vue hosts serve the same folded document through
//! their own emitted trees — one document, three running artifacts.

import { createRoot } from 'react-dom/client';
import Rung06 from './emitted/rung06.jsx';

export function App(): React.ReactElement {
  return (
    <main>
      <p className="caption">
        rung 06 — one document, three emitters: the same folded state renders as react, svelte, and vue.
      </p>
      <Rung06 />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
