//! IR project manager — loads, caches, and switches between IR documents.
//! Documents are fetched from /ir/<name>.json (copied from the Haxe corpus).
//! For MVP this is read-only; editing lands in a follow-up once the kernel
//! supports IR ops.

import { parseIrApp } from "./ir-parse.ts";
import { renderIrApp } from "./ir-render.ts";
import type { IrApp } from "./ir.ts";

export interface IrProject {
  readonly name: string;
  readonly app: IrApp;
}

export interface LoadResult {
  readonly ok: boolean;
  readonly project?: IrProject;
  readonly error?: string;
}

// Available corpus documents (copied from ~/Desktop/valoric/kernel/corpus/)
export const CORPUS_DOCS = [
  "studio",
  "feed",
  "menu",
  "queue",
  "stock",
  "todos",
  "tracker",
  "split",
  "gallery",
  "field",
] as const;

export type CorpusDocName = (typeof CORPUS_DOCS)[number];

const cache = new Map<string, IrApp>();

/** Load an IR document from /ir/<name>.json */
export async function loadIrProject(name: string): Promise<LoadResult> {
  const cached = cache.get(name);
  if (cached) {
    return { ok: true, project: { name, app: cached } };
  }

  try {
    const res = await fetch(`/ir/${name}.json`);
    if (!res.ok) {
      return { ok: false, error: `fetch ${name}: ${res.status}` };
    }
    const json = await res.text();
    const app = parseIrApp(json);
    cache.set(name, app);
    return { ok: true, project: { name, app } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Render an IR project into a DOM element */
export function renderProject(project: IrProject): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "ir-project";
  wrapper.dataset.project = project.name;

  const header = document.createElement("div");
  header.className = "ir-project-header";
  header.textContent = project.name;
  wrapper.appendChild(header);

  const content = renderIrApp(project.app);
  wrapper.appendChild(content);

  return wrapper;
}

/** Clear the document cache (for hot-reload) */
export function clearIrCache(): void {
  cache.clear();
}
