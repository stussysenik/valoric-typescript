//! apps/model-contract/review-cdp.ts — the browser leg of the served-browser
//! review packet (openspec/changes/generation-quality, task 1.4). A typed
//! minimal Chrome DevTools Protocol client: launch or reuse headless Chrome,
//! navigate to a served page at a given viewport width, capture a screenshot,
//! and collect page errors. The captured screenshots are EVIDENCE for the
//! user — this driver never judges pixels, it only records them.
//!
//! Runs on Node's global fetch + WebSocket; no browser dependency is
//! installed, the system Chrome binary is used.

/* eslint-disable no-await-in-loop */
/* eslint-disable unicorn/prefer-add-event-listener */

import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** The remote-debugging port this lane uses (the workspace face and scratch
 *  probes use other ports; a collision is refused at connect time). */
export const CDP_PORT = 9333;

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

/** One captured screenshot plus the page errors observed on its load. */
export interface ShotCapture {
  readonly width: number;
  readonly file: string;
  readonly bytes: number;
  readonly pageErrors: readonly string[];
}

interface CdpTarget {
  readonly type: string;
  readonly url: string;
  readonly webSocketDebuggerUrl: string;
}

interface Pending {
  resolve: (result: CdpResult) => void;
  reject: (err: Error) => void;
}

interface CdpResult {
  readonly result?: { readonly value?: unknown; readonly data?: string; readonly exceptionDetails?: unknown };
  readonly error?: { readonly message?: string };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Launch headless Chrome on CDP_PORT (reusing a live instance when present)
 *  and return the child process to kill at teardown, or null when reusing. */
export async function ensureChrome(port = CDP_PORT): Promise<ChildProcess | null> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json`);
    if (res.ok) return null;
  } catch {
    // not up — launch below
  }
  const child = spawn(
    CHROME,
    [
      '--headless=new',
      `--remote-debugging-port=${port}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      'about:blank',
    ],
    { stdio: 'ignore', detached: true },
  );
  child.unref();
  for (let i = 0; i < 40; i += 1) {
    await sleep(250);
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json`);
      if (res.ok) return child;
    } catch {
      // still booting
    }
  }
  child.kill();
  throw new Error(`chrome did not open the debug port ${port}`);
}

function pageTarget(port: number): Promise<CdpTarget> {
  return fetch(`http://127.0.0.1:${port}/json`)
    .then((res) => res.json() as Promise<CdpTarget[]>)
    .then((targets) => {
      const page = targets.find((t) => t.type === 'page' && !t.url.startsWith('chrome-extension:'));
      if (page === undefined) throw new Error('no page target on the debug port');
      return page;
    });
}

/** A minimal CDP session over one page: send, navigate, resize, capture,
 *  and a console/exception buffer. `pageErrors()` returns what the page
 *  itself reported — uncaught exceptions and console errors, never a
 *  judgment of the pixels. */
export class CdpSession {
  private readonly pending = new Map<number, Pending>();
  private seq = 0;
  private readonly errors: string[] = [];
  private readonly socket: WebSocket;

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.onmessage = (event) => {
      const msg = JSON.parse(String(event.data)) as { readonly id?: number; readonly method?: string; readonly params?: { readonly args?: readonly { readonly value?: unknown; readonly description?: unknown }[] }; readonly result?: CdpResult; readonly error?: { readonly message?: string } };
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const pending = this.pending.get(msg.id)!;
        this.pending.delete(msg.id);
        if (msg.error !== undefined) pending.reject(new Error(JSON.stringify(msg.error)));
        else pending.resolve(msg.result !== undefined ? { result: msg.result } : {});
        return;
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        const text = msg.params?.args?.[0]?.description ?? 'uncaught page exception';
        this.errors.push(String(text));
      }
      if (msg.method === 'Runtime.consoleAPICalled' && String(msg.params?.args?.[0]?.value) === 'valoric:error') {
        const text = msg.params?.args?.[1]?.description ?? msg.params?.args?.[1]?.value ?? '';
        this.errors.push(String(text));
      }
    };
  }

  static async connect(port = CDP_PORT): Promise<CdpSession> {
    const target = await pageTarget(port);
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise<void>((resolve, reject) => {
      socket.onopen = () => resolve();
      socket.onerror = () => reject(new Error('cdp websocket failed'));
    });
    return new CdpSession(socket);
  }

  private send(method: string, params: Record<string, unknown> = {}): Promise<CdpResult> {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async enable(): Promise<void> {
    await this.send('Page.enable');
    await this.send('Runtime.enable');
  }

  async setWidth(width: number, height = 1200): Promise<void> {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: false,
    });
  }

  async navigate(url: string): Promise<void> {
    await this.send('Page.navigate', { url });
    await sleep(600);
  }

  async screenshot(file: string): Promise<number> {
    const response = await this.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    const data = response.result?.data;
    if (typeof data !== 'string') throw new Error('screenshot returned no data');
    const bytes = Buffer.from(data, 'base64');
    fs.writeFileSync(file, bytes);
    return bytes.length;
  }

  /** The page's own reported errors — uncaught exceptions and console
   *  errors. A refusal rendered by the artifact shows here only if the page
   *  threw; the packet records them as evidence, never as a verdict. */
  pageErrors(): readonly string[] {
    return [...this.errors];
  }

  close(): void {
    this.socket.close();
  }
}

/** Capture the three falsifier widths of a served page into a packet dir.
 *  Returns the captures; the caller merges them into the manifest. */
export async function captureWidths(url: string, dir: string, widths: readonly number[]): Promise<ShotCapture[]> {
  const chrome = await ensureChrome();
  const session = await CdpSession.connect();
  const captures: ShotCapture[] = [];
  try {
    await session.enable();
    for (const width of widths) {
      await session.setWidth(width);
      await session.navigate(url);
      const file = path.join(dir, `${width}.png`);
      const bytes = await session.screenshot(file);
      captures.push({ width, file: path.basename(file), bytes, pageErrors: session.pageErrors() });
    }
  } finally {
    session.close();
    if (chrome !== null) chrome.kill();
  }
  return captures;
}
