//! The relay client seam (openspec/changes/relay). The transport is an
//! argument — the same `Call` shape the sibling's sync client uses — so the
//! whole seam is provable without a socket: node fetch in tests, the
//! browser's fetch in the app. The wire is the v0.1.0 log itself: a push is
//! a pull, the response is the merged canonical NDJSON log.

/** (method, target, body) -> response body; non-200 raises a RelayError. */
export type Call = (method: string, target: string, body: string) => Promise<string>;

/** The relay the face syncs with, by default. Loopback only — the bind law
 * (T20: the user ruled the relay open questions; axum serves, this is the
 * client half). */
export const RELAY_BASE_URL = 'http://127.0.0.1:4640';

/** A named relay refusal. `name` carries the refusal verbatim so a caller
 * can print it without re-deriving it (the shell's sync line prints
 * `err.name`). */
export class RelayError extends Error {
  readonly refusal: string;
  constructor(refusal: string) {
    super(refusal);
    this.refusal = refusal;
    this.name = refusal;
  }
}

/** The real transport: fetch over HTTP. A connection failure is
 * `relay_unreachable`; a non-200 answer is `relay_refused` with the server's
 * named reason. */
export function fetchCall(base: string = RELAY_BASE_URL): Call {
  return async (method, target, body) => {
    const init: RequestInit = {
      method,
      headers: { 'Content-Type': 'application/x-ndjson' },
    };
    if (method !== 'GET') init.body = body;
    let res: Response;
    try {
      res = await fetch(`${base}${target}`, init);
    } catch {
      throw new RelayError(`relay_unreachable: ${base}${target}`);
    }
    const text = await res.text();
    if (!res.ok) throw new RelayError(`relay_refused: ${text.trim()}`);
    return text;
  };
}

/** Push the local log; return the merged canonical NDJSON log. The project
 * id names one file on the relay — same id the local document persists
 * under. The local log is never touched here; adoption is the caller's. */
export async function syncProject(call: Call, project: string, log: string): Promise<string> {
  return call('POST', `/v0/sync/${encodeURIComponent(project)}`, log);
}

/** Adopt the relay's stored canonical log for a project (relay-clone: an
 * empty push is a pull — GET is the same bytes the sync response carries).
 * The local log is never touched here; adoption is the caller's, exactly as
 * `syncProject`. A project the relay does not hold is refused by name
 * (`clone_unknown_project`, 404), byte-neutral on both sides. */
export async function cloneProject(call: Call, project: string): Promise<string> {
  return call('GET', `/v0/sync/${encodeURIComponent(project)}`, '');
}

export interface MergeDescription {
  /** Events in the merged log that were absent locally. Never negative —
   * the merged log is the union. */
  readonly remoteCount: number;
  /** The writers of those events, in first-seen order. Writer classes only —
   * the v0.1.0 format has no device identity (T20). */
  readonly writers: readonly string[];
}

/** The event's identity across machines: the recorded data, sans local seq
 * — the same content key the merge law dedupes on. Field keys are sorted so
 * the key is order-independent (a hand-written local log and the relay's
 * canonical re-serialization may spell the same payload differently). */
function contentKey(line: string): string {
  const ev = JSON.parse(line) as {
    t: number;
    w: string;
    kind: string;
    payload: { path: string; fields: Record<string, number | null> };
  };
  const fields = Object.keys(ev.payload.fields)
    .toSorted()
    .map((k) => `${k}:${ev.payload.fields[k]}`)
    .join(',');
  return `${ev.t}|${ev.w}|${ev.kind}|${ev.payload.path}|${fields}`;
}

/** The pure conflict-UI readout: what did the merge bring in, and from
 * whom. Inputs are canonical NDJSON by contract (the relay refuses anything
 * else). */
export function describeMerge(local: string, merged: string): MergeDescription {
  const localKeys = new Set<string>();
  for (const line of local.split('\n')) {
    if (line !== '') localKeys.add(contentKey(line));
  }
  const writers: string[] = [];
  let remoteCount = 0;
  for (const line of merged.split('\n')) {
    if (line === '') continue;
    if (!localKeys.has(contentKey(line))) {
      remoteCount += 1;
      const w = (JSON.parse(line) as { w: string }).w;
      if (!writers.includes(w)) writers.push(w);
    }
  }
  return { remoteCount, writers };
}
