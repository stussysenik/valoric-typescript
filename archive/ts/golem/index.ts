import type { State, Op } from '../index.ts';
import { hashOp, initWasm } from '../canvas/binding.ts';

export interface Refusal {
  readonly rule: string;
  readonly path: string;
}

export interface GenerativeBrief {
  readonly archetype: string;
  readonly derivation: { kind: 'template' | 'import' | 'remix' | 'blank'; source: string };
  readonly description: string;
  readonly design: { theme: 'dark' | 'light'; responsive: readonly number[] };
  readonly refusals: readonly string[];
  readonly budget: { maxEvents: number; maxComponents: number };
}

// The 20 frozen prompts (16 from sibling asks.txt, plus 4 additional to reach 20)
export const FROZEN_PROMPTS = [
  "a counter with one button that adds one",
  "a page for a ramen shop with the name, the hours, and three dishes with prices",
  "a comic book shop page with a header, four featured titles, and the address",
  "a bookstore page with a staff picks section of five books and opening hours",
  "a photographer portfolio with a title, a short bio, and a grid of six photos",
  "a coffee shop page with the menu and a button that switches to the hours",
  "a barber shop page with the prices for four cuts and a phone number",
  "a bike repair shop page with three service tiers and what each one costs",
  "a dog grooming page with a list of services and a booking phone number",
  "a tutoring page with rates for three subjects and a short intro",
  "a band page with the tour dates and a link to the record",
  "a production call sheet for a film with schedule, cast, and departments",
  "a yoga studio page with the class schedule and a drop-in price",
  "a tattoo studio page with the artists, their styles, and the deposit",
  "a plant shop page with six plants in a grid and their prices",
  "a todo list where I type a task, press add, and see how many are left",
  "a simple calculator with buttons for plus and minus and a clear button",
  "a portfolio page for a writer with a list of publications and a contact email",
  "a movie collection page showing three movies, their ratings, and a search input",
  "a weather dashboard page showing the current temperature and a button to refresh"
];

// Predefined mock states for the 20 frozen prompts (used when no API key is present)
//
// Every entry carries the project version as document data (`meta/version`
// node, rung-10 spec §1) — the same three integer fields the pack reads; a
// tape entry without a version is a project whose document has no version,
// and the pack refuses it by name. The two adversarial entries stay invalid
// on their own construct (orphan expr / empty path) — that is what the golem
// rejection leg measures; the version node is not the refusal.
export const MOCK_TAPE: Record<string, State> = {
  "a counter with one button that adds one": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "count": { "x": 0 },
    "expr/clock": { "kind": 3 },
    "expr/call/add": { "kind": 2, "op": 0 },
    "expr/call/add/0": { "kind": 0, "value": 1 },
    "expr/call/add/1": { "kind": 1, "target:count.x": 1 }
  },
  "a page for a ramen shop with the name, the hours, and three dishes with prices": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "hours": 9 },
    "dish/1": { "tag": 1, "price": 12 },
    "dish/2": { "tag": 1, "price": 14 },
    "dish/3": { "tag": 1, "price": 15 }
  },
  "a comic book shop page with a header, four featured titles, and the address": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "titles_count": 4 }
  },
  "a bookstore page with a staff picks section of five books and opening hours": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "books": 5 }
  },
  "a photographer portfolio with a title, a short bio, and a grid of six photos": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "photos": 6 }
  },
  "a coffee shop page with the menu and a button that switches to the hours": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "active_tab": 0 }
  },
  "a barber shop page with the prices for four cuts and a phone number": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "cuts": 4 }
  },
  "a bike repair shop page with three service tiers and what each one costs": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "tiers": 3 }
  },
  "a dog grooming page with a list of services and a booking phone number": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "services": 5 }
  },
  "a tutoring page with rates for three subjects and a short intro": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "subjects": 3 }
  },
  "a band page with the tour dates and a link to the record": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "tour_dates": 5 }
  },
  "a production call sheet for a film with schedule, cast, and departments": {
  "meta/version": {
    "major": 0,
    "minor": 1,
    "patch": 0
  },
  "meta/template/call-sheet": {
    "rung": 4
  },
  "theme:active": {
    "active": 0,
    "color:bg": 921104,
    "color:accent": 6061311,
    "type:display": 28
  },
  "sheet": {
    "tag": 4,
    "x": 0,
    "y": 0,
    "w": 640,
    "h": 800
  },
  "sheet/header": {
    "tag": 5,
    "x": 24,
    "y": 24,
    "w": 592,
    "h": 64
  },
  "content:sheet/header/Production%20Call%20Sheet": {},
  "sheet/schedule": {
    "tag": 3,
    "x": 24,
    "y": 112,
    "w": 592,
    "h": 200
  },
  "content:sheet/schedule/08%3A00%20-%20Crew%20Call%20%7C%2009%3A00%20-%20Rehearsal": {},
  "sheet/cast": {
    "tag": 3,
    "x": 24,
    "y": 340,
    "w": 284,
    "h": 200
  },
  "content:sheet/cast/Cast%20List%3A%20LEAD%2C%20SUPPORTING%2C%20EXTRAS": {},
  "sheet/deps": {
    "tag": 3,
    "x": 332,
    "y": 340,
    "w": 284,
    "h": 200
  },
  "content:sheet/deps/Departments%3A%20Art%2C%20Camera%2C%20Wardrobe%2C%20Lighting": {},
  "sheet/footer": {
    "tag": 6,
    "x": 24,
    "y": 570,
    "w": 592,
    "h": 64
  },
  "content:sheet/footer/Status%3A%20APPROVED%20-%20DO%20NOT%20EDIT": {}
},
  "a yoga studio page with the class schedule and a drop-in price": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "classes": 4 }
  },
  "a tattoo studio page with the artists, their styles, and the deposit": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "artists": 3 }
  },
  "a plant shop page with six plants in a grid and their prices": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "plants": 6 }
  },
  // Prompt 16 todo list: a valid root carrying a stray `expr/node/0` that no
  // root references. The grammar refuses the stray path by name (orphan_node);
  // `toApp` converts the root cleanly, so this entry is adversarial for the
  // rate leg but still bridges IR-6. One of two entries that pin the rate.
  "a todo list where I type a task, press add, and see how many are left": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "root": { "kind": 0, "dir": 1 },
    "expr/node/0": { "kind": 0, "value": 1 }
  },
  // Prompt 17 simple calculator: an empty path — the grammar refuses it by name
  // (empty_path). The second adversarial entry; together they pin the rate.
  "a simple calculator with buttons for plus and minus and a clear button": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "": { "x": 1 }
  },
  "a portfolio page for a writer with a list of publications and a contact email": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "publications": 3 }
  },
  "a movie collection page showing three movies, their ratings, and a search input": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "movies": 3 }
  },

  "a weather dashboard page showing the current temperature and a button to refresh": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "shop": { "tag": 0, "temp": 22 }
  },

  // --- Showcase frozen prompts (GS-4 mechanical reward) ---
  // Three valid task-board structures, each depth >= 4 and components in
  // [4, 24] so they pass the depth/component-count quality gate. Assigned two
  // prompts each. All well-formed, so validateOpAgainstState accepts them and
  // the showcase rejection rate pins to 0.0% at baseline.
  "a task board with a board list, board detail, columns, cards, and a new task form": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 1, "gap": 2 },
    "app/list": { "kind": 4, "src": 0 },
    "app/list/item": { "kind": 0 },
    "app/list/item/name": { "kind": 1 },
    "app/detail": { "kind": 0 },
    "app/detail/cols": { "kind": 4, "src": 1 },
    "app/detail/cols/col": { "kind": 0 },
    "app/detail/cols/col/card": { "kind": 0 },
    "app/detail/cols/col/card/title": { "kind": 1 },
    "app/form": { "kind": 0 },
    "app/form/submit": { "kind": 2, "act": 0, "act_cell": 1, "to": 1 },
    "app/screen": { "kind": 7, "at": 2 },
    "cell:boards": { "ty": 1, "init": 0 },
    "cell:cards": { "ty": 1, "init": 0 },
    "cell:route": { "ty": 1, "init": 0 }
  },
  "a board detail view with columns, cards, and a new task form": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 1, "gap": 2 },
    "app/list": { "kind": 4, "src": 0 },
    "app/list/item": { "kind": 0 },
    "app/list/item/name": { "kind": 1 },
    "app/detail": { "kind": 0 },
    "app/detail/cols": { "kind": 4, "src": 1 },
    "app/detail/cols/col": { "kind": 0 },
    "app/detail/cols/col/card": { "kind": 0 },
    "app/detail/cols/col/card/title": { "kind": 1 },
    "app/form": { "kind": 0 },
    "app/form/submit": { "kind": 2, "act": 0, "act_cell": 1, "to": 1 },
    "app/screen": { "kind": 7, "at": 2 },
    "cell:boards": { "ty": 1, "init": 0 },
    "cell:cards": { "ty": 1, "init": 0 },
    "cell:route": { "ty": 1, "init": 0 }
  },
  "a kanban board with three columns and a card in each column": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 0, "gap": 2 },
    "app/col1": { "kind": 0 },
    "app/col1/card": { "kind": 0 },
    "app/col1/card/title": { "kind": 1 },
    "app/col2": { "kind": 0 },
    "app/col2/card": { "kind": 0 },
    "app/col2/card/title": { "kind": 1 },
    "app/col3": { "kind": 0 },
    "app/col3/card": { "kind": 0 },
    "app/col3/card/title": { "kind": 1 },
    "app/form": { "kind": 0 },
    "app/form/add": { "kind": 2, "act": 0, "act_cell": 0, "to": 1 },
    "cell:tasks": { "ty": 1, "init": 0 }
  },
  "a project board with a board list and a selected board detail": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 0, "gap": 2 },
    "app/col1": { "kind": 0 },
    "app/col1/card": { "kind": 0 },
    "app/col1/card/title": { "kind": 1 },
    "app/col2": { "kind": 0 },
    "app/col2/card": { "kind": 0 },
    "app/col2/card/title": { "kind": 1 },
    "app/col3": { "kind": 0 },
    "app/col3/card": { "kind": 0 },
    "app/col3/card/title": { "kind": 1 },
    "app/form": { "kind": 0 },
    "app/form/add": { "kind": 2, "act": 0, "act_cell": 0, "to": 1 },
    "cell:tasks": { "ty": 1, "init": 0 }
  },
  "a todo list where I add tasks and see how many are left": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 1, "gap": 2 },
    "app/add": { "kind": 2, "act": 0, "act_cell": 1, "to": 1 },
    "app/tasks": { "kind": 4, "src": 2 },
    "app/tasks/task": { "kind": 0 },
    "app/tasks/task/label": { "kind": 1 },
    "app/count": { "kind": 1 },
    "cell:task": { "ty": 2, "init": 0 },
    "cell:total": { "ty": 1, "init": 0 },
    "cell:items": { "ty": 1, "init": 0 }
  },
  "a task board router with a board list and a board detail": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 1, "gap": 2 },
    "app/add": { "kind": 2, "act": 0, "act_cell": 1, "to": 1 },
    "app/tasks": { "kind": 4, "src": 2 },
    "app/tasks/task": { "kind": 0 },
    "app/tasks/task/label": { "kind": 1 },
    "app/count": { "kind": 1 },
    "cell:task": { "ty": 2, "init": 0 },
    "cell:total": { "ty": 1, "init": 0 },
    "cell:items": { "ty": 1, "init": 0 }
  },
  // --- GS-6: dashboard brief mock states (SHOWCASE_FROZEN_PROMPTS_B) ---
  // Same proven kind-structure as the task-board set (depth >= 4, components
  // in [4, 24]), dashboard-themed paths. All well-formed, so both briefs pin
  // to 0.0% rejection at baseline and the two-run comparison is meaningful.
  "a metrics dashboard with a stat grid, an activity list, and a filter form": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 1, "gap": 2 },
    "app/stats": { "kind": 4, "src": 0 },
    "app/stats/stat": { "kind": 0 },
    "app/stats/stat/value": { "kind": 1 },
    "app/list": { "kind": 4, "src": 1 },
    "app/list/item": { "kind": 0 },
    "app/list/item/label": { "kind": 1 },
    "app/form": { "kind": 0 },
    "app/form/submit": { "kind": 2, "act": 0, "act_cell": 1, "to": 1 },
    "app/screen": { "kind": 7, "at": 2 },
    "cell:metrics": { "ty": 1, "init": 0 },
    "cell:activity": { "ty": 1, "init": 0 },
    "cell:route": { "ty": 1, "init": 0 }
  },
  "a dashboard activity list with a filter form and a stat grid": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 1, "gap": 2 },
    "app/stats": { "kind": 4, "src": 0 },
    "app/stats/stat": { "kind": 0 },
    "app/stats/stat/value": { "kind": 1 },
    "app/list": { "kind": 4, "src": 1 },
    "app/list/item": { "kind": 0 },
    "app/list/item/label": { "kind": 1 },
    "app/form": { "kind": 0 },
    "app/form/submit": { "kind": 2, "act": 0, "act_cell": 1, "to": 1 },
    "app/screen": { "kind": 7, "at": 2 },
    "cell:metrics": { "ty": 1, "init": 0 },
    "cell:activity": { "ty": 1, "init": 0 },
    "cell:route": { "ty": 1, "init": 0 }
  },
  "a dashboard with four stat cards and an activity feed": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 0, "gap": 2 },
    "app/stat1": { "kind": 0 },
    "app/stat1/value": { "kind": 1 },
    "app/stat2": { "kind": 0 },
    "app/stat2/value": { "kind": 1 },
    "app/stat3": { "kind": 0 },
    "app/stat3/value": { "kind": 1 },
    "app/stat4": { "kind": 0 },
    "app/stat4/value": { "kind": 1 },
    "app/list": { "kind": 4, "src": 1 },
    "app/list/item": { "kind": 0 },
    "app/list/item/label": { "kind": 1 },
    "cell:metrics": { "ty": 1, "init": 0 },
    "cell:activity": { "ty": 1, "init": 0 }
  },
  "a metrics panel with a stat grid and a selected activity list": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 0, "gap": 2 },
    "app/stat1": { "kind": 0 },
    "app/stat1/value": { "kind": 1 },
    "app/stat2": { "kind": 0 },
    "app/stat2/value": { "kind": 1 },
    "app/stat3": { "kind": 0 },
    "app/stat3/value": { "kind": 1 },
    "app/stat4": { "kind": 0 },
    "app/stat4/value": { "kind": 1 },
    "app/list": { "kind": 4, "src": 1 },
    "app/list/item": { "kind": 0 },
    "app/list/item/label": { "kind": 1 },
    "cell:metrics": { "ty": 1, "init": 0 },
    "cell:activity": { "ty": 1, "init": 0 }
  },
  "a dashboard where I filter activity and see the stat totals": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 1, "gap": 2 },
    "app/stats": { "kind": 4, "src": 0 },
    "app/stats/stat": { "kind": 0 },
    "app/stats/stat/value": { "kind": 1 },
    "app/filter": { "kind": 0 },
    "app/filter/submit": { "kind": 2, "act": 0, "act_cell": 1, "to": 1 },
    "app/total": { "kind": 1 },
    "cell:metrics": { "ty": 1, "init": 0 },
    "cell:activity": { "ty": 1, "init": 0 }
  },
  "a dashboard router with a stat grid and an activity panel": {
    "meta/version": { "major": 0, "minor": 1, "patch": 0 },
    "app": { "kind": 0, "dir": 1, "gap": 2 },
    "app/stats": { "kind": 4, "src": 0 },
    "app/stats/stat": { "kind": 0 },
    "app/stats/stat/value": { "kind": 1 },
    "app/filter": { "kind": 0 },
    "app/filter/submit": { "kind": 2, "act": 0, "act_cell": 1, "to": 1 },
    "app/total": { "kind": 1 },
    "cell:metrics": { "ty": 1, "init": 0 },
    "cell:activity": { "ty": 1, "init": 0 }
  }
};

/**
 * The showcase brief's frozen prompt set (GS-4 mechanical reward). Measured by
 * `measureRate` over these keys; each maps to a well-formed MOCK_TAPE state, so
 * the showcase rejection rate pins to 0.0% at baseline.
 */
export const SHOWCASE_FROZEN_PROMPTS = [
  "a task board with a board list, board detail, columns, cards, and a new task form",
  "a board detail view with columns, cards, and a new task form",
  "a kanban board with three columns and a card in each column",
  "a project board with a board list and a selected board detail",
  "a todo list where I add tasks and see how many are left",
  "a task board router with a board list and a board detail"
];

/**
 * The second showcase brief's frozen prompt set (GS-6 two-run comparison).
 * Each maps to a well-formed MOCK_TAPE state (same proven kind-structure as the
 * task-board set, dashboard-themed paths), so both briefs' acceptance is
 * measurable offline-deterministically. Assigned in the same 2-per-structure
 * pattern as SHOWCASE_FROZEN_PROMPTS.
 */
export const SHOWCASE_FROZEN_PROMPTS_B = [
  "a metrics dashboard with a stat grid, an activity list, and a filter form",
  "a dashboard activity list with a filter form and a stat grid",
  "a dashboard with four stat cards and an activity feed",
  "a metrics panel with a stat grid and a selected activity list",
  "a dashboard where I filter activity and see the stat totals",
  "a dashboard router with a stat grid and an activity panel"
];

/**
 * Diffs current state against target state to produce an Op.
 */
export function diffStates(current: State, target: State): Omit<Op, "id"> {
  const fwd: Record<string, Record<string, number | null>> = {};
  const inv: Record<string, Record<string, number | null>> = {};

  // Find additions and modifications
  for (const [path, fields] of Object.entries(target)) {
    const currentFields = current[path] || {};
    for (const [k, v] of Object.entries(fields)) {
      if (currentFields[k] !== v) {
        if (!fwd[path]) fwd[path] = {};
        if (!inv[path]) inv[path] = {};
        fwd[path][k] = v;
        inv[path][k] = currentFields[k] !== undefined ? currentFields[k] : null;
      }
    }
  }

  // Find deletions
  for (const [path, fields] of Object.entries(current)) {
    const targetFields = target[path];
    if (!targetFields) {
      if (!fwd[path]) fwd[path] = {};
      if (!inv[path]) inv[path] = {};
      for (const [k, v] of Object.entries(fields)) {
        fwd[path][k] = null;
        inv[path][k] = v;
      }
    } else {
      for (const [k, v] of Object.entries(fields)) {
        if (targetFields[k] === undefined) {
          if (!fwd[path]) fwd[path] = {};
          if (!inv[path]) inv[path] = {};
          fwd[path][k] = null;
          inv[path][k] = v;
        }
      }
    }
  }

  return {
    name: "golem",
    fwd,
    inv,
    from: 0,
    to: 0
  };
}

function cleanJsonResponse(text: string): string {
  let cleaned = text.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\n/, "");
    cleaned = cleaned.replace(/\n```$/, "");
  }
  return cleaned.trim();
}

const CALL_SHEET_PROMPT = 'a production call sheet for a film with schedule, cast, and departments';

/** True when the main module is a repo test file: the deterministic tape gate
 * must never pick up local keys. The runner may run this in an isolated
 * worker whose execArgv lacks the parent's `--test-*` flags, so the reliable
 * signal is the entry path itself — a `*.test.ts` file or a basename starting
 * with "test". */
function isTestProcess(): boolean {
  if (typeof process === "undefined") return false;
  const main: string | undefined = process.argv[1];
  if (!main) return false;
  const base = main.split("/").pop() ?? "";
  return base.endsWith(".test.ts") || base.startsWith("test");
}

/** When set (verify.sh gates the CLI offline), force the keyless mock tape
 *  regardless of argv shape — the deterministic baseline must not depend on
 *  a live key being absent by accident. Opt-in only; tests never set it. */
function forceMock(): boolean {
  return typeof process !== "undefined" && process.env.VALORIC_MOCK === "1";
}

/** Load KEY=VALUE lines from `.env.local` at the repo root (Node only).
 * Never fails and never applies to test processes or the browser: no file or
 * a test run yields {}. */
async function localEnv(): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (isTestProcess() || forceMock()) return out;
  if (typeof process === "undefined" || typeof process.env === "undefined") return out;
  try {
    const { readFileSync } = await import("node:fs");
    const raw = readFileSync(`${process.cwd()}/.env.local`, "utf8");
    for (const line of raw.split("\n")) {
      const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line.trim());
      if (m && m[1] !== undefined && m[2] !== undefined) out[m[1]] = m[2];
    }
  } catch {
    // no .env.local reachable from cwd — process.env only
  }
  return out;
}

/** Route the named rung-04 patient without requiring one exact UI chip string. */
function canonicalPrompt(prompt: string): string {
  const normalized = prompt.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const isCallSheet = normalized.includes('call sheet') || normalized.includes('callsheet');
  const isProductionRequest = normalized.includes('production') || normalized.includes('film') || normalized.includes('shoot');
  if (isCallSheet && isProductionRequest) return CALL_SHEET_PROMPT;
  return prompt;
}

/**
 * Query the Cerebras, Groq, or Modal model or fall back to the local tape.
 * Computes and returns the resulting Op.
 */
export async function propose(
  prompt: string,
  currentState: State,
  apiKey?: string
): Promise<Op> {
  await initWasm();
  const routedPrompt = canonicalPrompt(prompt);
  // A test process stays keyless regardless of the developer's shell: the
  // tape gate must be deterministic, so neither .env.local (localEnv) nor
  // exported process.env keys are read. isTestProcess() is the single switch;
  // VALORIC_MOCK=1 opts the CLI into the same keyless path for offline gates.
  const test = isTestProcess() || forceMock();
  const env = !test && typeof process !== "undefined" ? process.env : {};
  const fileEnv = await localEnv();
  const cerebrasKey = env.CEREBRAS_API_KEY ?? fileEnv.CEREBRAS_API_KEY;
  const groqKey = env.GROQ_API_KEY ?? fileEnv.GROQ_API_KEY;
  const modalToken = env.MODAL_PROXY_TOKEN ?? fileEnv.MODAL_PROXY_TOKEN;

  let url = "";
  let model = "";
  let key = apiKey;

  if (key) {
    // If apiKey is explicitly provided, default to Groq
    url = "https://api.groq.com/openai/v1/chat/completions";
    model = "llama-3.3-70b-versatile";
  } else if (cerebrasKey) {
    key = cerebrasKey;
    url = "https://api.cerebras.ai/v1/chat/completions";
    model = "gpt-oss-120b";
  } else if (groqKey) {
    key = groqKey;
    url = "https://api.groq.com/openai/v1/chat/completions";
    model = "llama-3.3-70b-versatile";
  } else if (modalToken) {
    key = modalToken;
    url = "https://inference.us-west.modal.direct/v1/chat/completions";
    model = "senik456--ep-kimi-k3-server.us-west.modal.direct";
  }

  let targetState: State;

  if (!key) {
    // No API key, fall back to tape
    const mock = MOCK_TAPE[routedPrompt];
    if (!mock) {
      throw new Error(`No mock response recorded for prompt: "${routedPrompt}"`);
    }
    targetState = mock;
  } else {
    // Call live API
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: "system",
            content: `You write one JSON document representing a document state in a fixed grammar. No prose, no markdown, no HTML.
The JSON must be a single flat object mapping path strings to records of field name strings and integer values.

Complete valid example (a counter: one button whose click adds 1 to a count):
{
  "meta/version": { "major": 0, "minor": 1, "patch": 0 },
  "button": { "hit": 0 },
  "count": { "x": 0 },
  "wire:button.hit->count.x": { "active": 1 },
  "expr/clock": { "kind": 3 },
  "expr/call/add": { "kind": 2, "op": 0 },
  "expr/call/add/0": { "kind": 0, "value": 1 },
  "expr/call/add/1": { "kind": 1, "target:count.x": 1 }
}

Path rules:
- "meta/version" is required: { "major": 0, "minor": 1, "patch": 0 }.
- Other plain paths (e.g. "button", "count") are UI nodes with any integer fields.
- Paths starting with "expr/" represent expression trees:
  - Every node has "kind" (0 = Lit, 1 = Ref, 2 = Call, 3 = Clock).
  - Lit nodes carry "value" (integer).
  - Ref nodes carry a single "target:<path>.<field>" key (value 1).
  - Call nodes carry "op" (0 = add, 1 = sub, 2 = mul, 3 = div, 4 = min, 5 = max, 6 = lerp) and child nodes at paths parent-path/i for i = 0..arity.
  - Never invent op names: "expr/call/inc" is illegal; the numeric op code is the name.
- Paths starting with "wire:" represent wires, spelled exactly "wire:<from-path>.<from-field>-><to-path>.<to-field>" with field "active" (0 or 1).
  - A wire's source and target MUST be a dotted path to an existing field on an existing plain UI node (as in the example: "wire:button.hit->count.x").
  - "expr/" paths can NEVER be a wire source or target; expression trees evaluate automatically and are never wired.
  - A wire to a node without a dotted field (e.g. "wire:button->count") is illegal.
- Paths starting with "motion:" represent motions (e.g. "motion:target_path") with fields "active" (0 or 1), "start" (int), "end" (int), "duration" (int > 0).

Output only the raw JSON object.`
          },
          {
            role: "user",
             content: `Current state: ${JSON.stringify(currentState)}
User request: ${routedPrompt}
Propose the new document state.`
          }
        ],
        temperature: 0.0,
        max_tokens: 4096
      })
    });

    if (!response.ok) {
      throw new Error(`API error (${model}): HTTP ${response.status} ${response.statusText}`.trim());
    }

    const result = (await response.json()) as { choices?: ReadonlyArray<{ message?: { content?: string } }> };
    const content = result.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error(`Empty completion from ${model}`);
    }

  try {
    targetState = JSON.parse(cleanJsonResponse(content)) as State;
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : typeof err === 'string' ? err : String(err);
    throw new Error(`Failed to parse ${model} response as JSON: ${detail}\nResponse: ${content}`, { cause: err });
  }
  }

  // Diff states to produce the op and compute its hash
  const partialOp = diffStates(currentState, targetState);
  return hashOp(partialOp);
}

/**
 * Generate a complete application state from a GenerativeBrief.
 */
export async function proposeApp(
  brief: GenerativeBrief,
  apiKey?: string
): Promise<Op> {
  await initWasm();
  const test = isTestProcess() || forceMock();
  const routedPrompt = canonicalPrompt(brief.description);
  // A test process stays keyless regardless of the developer's shell: the
  // tape gate must be deterministic, so neither .env.local (localEnv) nor
  // exported process.env keys are read. isTestProcess() is the single switch;
  // VALORIC_MOCK=1 opts the CLI into the same keyless path for offline gates.
  const env = !test && typeof process !== "undefined" ? process.env : {};
  const fileEnv = await localEnv();
  const cerebrasKey = env.CEREBRAS_API_KEY ?? fileEnv.CEREBRAS_API_KEY;
  const groqKey = env.GROQ_API_KEY ?? fileEnv.GROQ_API_KEY;
  const modalToken = env.MODAL_PROXY_TOKEN ?? fileEnv.MODAL_PROXY_TOKEN;

  let url = "";
  let model = "";
  let key = apiKey;

  if (key) {
    url = "https://api.groq.com/openai/v1/chat/completions";
    model = "llama-3.3-70b-versatile";
  } else if (cerebrasKey) {
    key = cerebrasKey;
    url = "https://api.cerebras.ai/v1/chat/completions";
    model = "gpt-oss-120b";
  } else if (groqKey) {
    key = groqKey;
    url = "https://api.groq.com/openai/v1/chat/completions";
    model = "llama-3.3-70b-versatile";
  } else if (modalToken) {
    key = modalToken;
    url = "https://inference.us-west.modal.direct/v1/chat/completions";
    model = "senik456--ep-kimi-k3-server.us-west.modal.direct";
  }

  let targetState: State;

  if (!key) {
    const mock = MOCK_TAPE[routedPrompt];
    if (!mock) {
      throw new Error(`No mock response recorded for generative brief prompt: "${routedPrompt}"`);
    }
    targetState = mock;
  } else {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: "system",
            content: `You write one JSON document representing a document state in a fixed grammar. No prose, no markdown, no HTML.
The JSON must be a single flat object mapping path strings to records of field name strings and integer values.

Paths starting with "expr/" represent expression trees:
- Every node has "kind" (0 = Lit, 1 = Ref, 2 = Call, 3 = Clock).
- Lit nodes carry "value" (integer).
- Ref nodes carry a single "target:<path>.<field>" key (value 1).
- Call nodes carry "op" (0 = add, 1 = sub, 2 = mul, 3 = div, 4 = min, 5 = max, 6 = lerp) and child nodes at paths parent-path/i for i = 0..arity.

Output only the raw JSON object.`
          },
          {
            role: "user",
             content: `Archetype: ${brief.archetype}\nDescription: ${brief.description}\nConstraints: ${brief.budget.maxComponents} components max.\nPropose the new document state.`
          }
        ],
        temperature: 0.0,
        max_tokens: 4096
      })
    });

    if (!response.ok) {
      throw new Error(`API error (${model}): ${response.statusText}`);
    }

    const result = (await response.json()) as { choices?: ReadonlyArray<{ message?: { content?: string } }> };
    const content = result.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error(`Empty completion from ${model}`);
    }

    try {
      targetState = JSON.parse(cleanJsonResponse(content)) as State;
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : typeof err === 'string' ? err : String(err);
      throw new Error(`Failed to parse ${model} response as JSON: ${detail}\nResponse: ${content}`, { cause: err });
    }
  }

  const partialOp = diffStates({}, targetState);
  return hashOp(partialOp);
}
