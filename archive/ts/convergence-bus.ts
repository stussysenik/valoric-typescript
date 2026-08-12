//! The convergence event bus — the in-process fan-out that makes one edit
//! repaint many surfaces. The whole Valoric thesis (CLAUDE.md §1: "an edit in
//! any verb is the same event on the same document, and the other two see it
//! immediately") rests on this being a broadcast, not a round-trip: a surface
//! commits an op to its engine, then notifies the bus; every pane subscribed
//! to that bus re-reads the same folded state and repaints. No relay, no
//! server — simultaneity is a local broadcast. The relay (ts/relay.ts) is the
//! cross-device seam; this is the same-browser seam the multi-surface demo
//! fans out over.

export type Subscriber = () => void;

/** A many-to-many broadcast: subscribe returns an unsubscribe handle. */
export class ConvergenceBus {
  private readonly subscribers = new Set<Subscriber>();

  public subscribe(fn: Subscriber): () => void {
    this.subscribers.add(fn);
    return () => {
      this.subscribers.delete(fn);
    };
  }

  /** Fan out to every subscriber. A subscriber that throws must not stop the
   * others — one slow pane must not freeze the rest. */
  public notify(): void {
    for (const fn of this.subscribers) {
      try {
        fn();
      } catch {
        // A pane that fails to paint must not silence the others; the bus is
        // a broadcast, not a transaction.
      }
    }
  }

  public get size(): number {
    return this.subscribers.size;
  }
}
