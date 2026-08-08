//! Projects: one project is one document on disk (VISION.md §11). The project
//! list is a record separate from any single document — the list lives under
//! one key, each project's log under its own (`valoric:doc:<id>`). Pure of the
//! DOM: the shell renders the store, never the other way around.

export interface Project {
  readonly id: string;
  readonly name: string;
}

export interface ProjectStore {
  list(): readonly Project[];
  create(name: string): Project;
  rename(id: string, name: string): void;
  remove(id: string): void;
  lastOpen(): string | null;
  remember(id: string): void;
  docKey(id: string): string;
}

/** The list key, the last-open key, and the per-document key prefix. */
export const PROJECTS_KEY = 'valoric:projects';
export const LAST_KEY = 'valoric:last';
export const DOC_PREFIX = 'valoric:doc:';

/** A fresh id needs no collision machinery at the MVP scale: time base + a
 * short random tail, both readable in a debugger. */
export function newId(): string {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function parseList(raw: string | null): Project[] {
  if (raw === null || raw === '') return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // A corrupt list reads as empty (the store's own contract, above): the
    // list is chrome, not the document — a raw SyntaxError must never escape
    // a boot-adjacent read (the shell boots through list()).
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const projects: Project[] = [];
  for (const entry of parsed) {
    if (typeof entry !== 'object' || entry === null) continue;
    const rec = entry as Record<string, unknown>;
    const id = rec['id'];
    const name = rec['name'];
    if (typeof id !== 'string' || typeof name !== 'string') continue;
    projects.push({ id, name });
  }
  return projects;
}

/** The store over any Storage-shaped backing (localStorage in the browser,
 * a fake in the gate). A corrupt list reads as empty — the project list is
 * chrome, not the document; a corrupt list must not crash the app. Removing a
 * project removes its document: a removed project must not leave its log
 * behind on disk. */
export function projectStore(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = globalThis.localStorage): ProjectStore {
  const writeList = (projects: readonly Project[]): void => {
    storage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  };

  return {
    list: () => parseList(storage.getItem(PROJECTS_KEY)),

    create: (name) => {
      const project: Project = { id: newId(), name };
      writeList([...parseList(storage.getItem(PROJECTS_KEY)), project]);
      return project;
    },

    rename: (id, name) => {
      const projects = parseList(storage.getItem(PROJECTS_KEY)).map((p) =>
        p.id === id ? Object.assign({}, p, { name }) : p,
      );
      writeList(projects);
    },

    remove: (id) => {
      writeList(parseList(storage.getItem(PROJECTS_KEY)).filter((p) => p.id !== id));
      if (lastOpen(storage) === id) storage.setItem(LAST_KEY, '');
      storage.removeItem(`${DOC_PREFIX}${id}`);
    },

    lastOpen: () => lastOpen(storage),

    remember: (id) => {
      storage.setItem(LAST_KEY, id);
    },

    docKey: (id) => `${DOC_PREFIX}${id}`,
  };
}

function lastOpen(storage: Pick<Storage, 'getItem' | 'setItem'>): string | null {
  const value = storage.getItem(LAST_KEY);
  return value !== null && value !== '' ? value : null;
}
