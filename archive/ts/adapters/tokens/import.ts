//! ts/adapters/tokens/import.ts — the import-tokens lane (openspec/changes/
//! projections, specs/import-tokens): a design-token file (JSON) is a
//! projection into the document — representable tokens become `theme:` nodes
//! through the standard writer (`w: "import"`), everything else refuses by
//! name with zero bytes (VISION §4).
//!
//! The format law (documented, tested both ways): a token file is a JSON
//! object of `"kind:name": value` entries over the closed kind set
//! `color | type | spacing | radius | motion`. Colors are `#RRGGBB` hex
//! strings packed to 0xRRGGBB (DESIGN.md scale); type/spacing/radius are
//! non-negative integer px; motion is a non-negative integer ms. A key with
//! an unknown kind prefix is refused — never silently dropped. Keys are
//! planned in sorted order, so the same file plans the same events twice.
//!
//! The refusals (the contract's `reason` spelling, one per construct):
//! - `import_token_unreadable` — the file is not a JSON object;
//! - `import_token_unpackable` — a hex color that does not pack to 0xRRGGBB
//!   (digit count, non-hex, alpha — the document has no alpha field);
//! - `import_token_non_integer` — a fraction or string where an integer is
//!   required;
//! - `import_token_out_of_range` — a negative size or duration;
//! - `import_token_unknown_kind` — a key outside the closed kind set;
//! - `projection_silent_drop` — the law, never a fired path: every token
//!   either imports or refuses by name;
//! - `projection_too_large` — more than MAX_TOKENS entries refuses before
//!   any import begins.

import type { Append, Importer, ProjectionEvent, ProjectionPlan, Refusal } from '../contract.ts';

/** The closed kind set and its value domain. */
export const TOKEN_KINDS = ['color', 'type', 'spacing', 'radius', 'motion'] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];

/** The token-count cap: a file above it refuses before any import begins. */
export const MAX_TOKENS = 256;

/** The default theme root: folded tokens live under `theme/<kind>/<name>`. */
export const THEME_ROOT = 'theme';

const HEX6 = /^#?([0-9a-fA-F]{6})$/;

/** `"kind:name"` split at the first colon; both parts non-empty. */
function splitName(key: string): readonly [string, string] | null {
  const colon = key.indexOf(':');
  if (colon <= 0 || colon === key.length - 1) return null;
  return [key.slice(0, colon), key.slice(colon + 1)];
}

function isColor(kind: string): kind is 'color' {
  return kind === 'color';
}

function isSizeKind(kind: string): kind is 'type' | 'spacing' | 'radius' | 'motion' {
  return kind === 'type' || kind === 'spacing' || kind === 'radius' || kind === 'motion';
}

/** One token kind's value law: the closed set of representable values. */
type ValueLaw = (kind: TokenKind, name: string, value: unknown) => ProjectionEvent | Refusal;

const colorLaw: ValueLaw = (kind, name, value) => {
  if (typeof value !== 'string') {
    return { path: THEME_ROOT, construct: `${kind}:${name}`, reason: 'import_token_unpackable' };
  }
  const match = HEX6.exec(value.trim());
  if (match === null) {
    return { path: THEME_ROOT, construct: `${kind}:${name}`, reason: 'import_token_unpackable' };
  }
  return { path: `${THEME_ROOT}/${kind}/${name}`, fields: { value: Number.parseInt(match[1]!, 16) } };
};

const sizeLaw: ValueLaw = (kind, name, value) => {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { path: THEME_ROOT, construct: `${kind}:${name}`, reason: 'import_token_non_integer' };
  }
  if (!Number.isInteger(value)) {
    return { path: THEME_ROOT, construct: `${kind}:${name}`, reason: 'import_token_non_integer' };
  }
  if (value < 0) {
    return { path: THEME_ROOT, construct: `${kind}:${name}`, reason: 'import_token_out_of_range' };
  }
  return { path: `${THEME_ROOT}/${kind}/${name}`, fields: { value } };
};

/** Plans a token file into theme-node writes and named refusals. Pure and
 * deterministic: the same input plans the same events and refusals twice. */
export function planTokenImport(input: string): ProjectionPlan {
  const events: ProjectionEvent[] = [];
  const refusals: Refusal[] = [];

  let file: unknown;
  try {
    file = JSON.parse(input);
  } catch {
    refusals.push({ path: THEME_ROOT, construct: 'tokens', reason: 'import_token_unreadable' });
    return { events, refusals };
  }
  if (typeof file !== 'object' || file === null || Array.isArray(file)) {
    refusals.push({ path: THEME_ROOT, construct: 'tokens', reason: 'import_token_unreadable' });
    return { events, refusals };
  }

  const entries = Object.entries(file as Readonly<Record<string, unknown>>);
  if (entries.length > MAX_TOKENS) {
    refusals.push({ path: THEME_ROOT, construct: 'tokens', reason: 'projection_too_large' });
    return { events, refusals };
  }

  for (const [key, value] of entries.toSorted(([a], [b]) => a.localeCompare(b))) {
    const parts = splitName(key);
    if (parts === null) {
      refusals.push({ path: THEME_ROOT, construct: key, reason: 'import_token_unknown_kind' });
      continue;
    }
    const [kind, name] = parts;
    const law = isColor(kind)
      ? { kind, law: colorLaw }
      : isSizeKind(kind)
        ? { kind, law: sizeLaw }
        : null;
    if (law === null) {
      refusals.push({ path: THEME_ROOT, construct: key, reason: 'import_token_unknown_kind' });
      continue;
    }
    const outcome = law.law(law.kind, name, value);
    if ('fields' in outcome) events.push(outcome);
    else refusals.push(outcome);
  }

  return { events, refusals };
}

/** Appends a plan through the same sink a human drag takes (one gesture, the
 * paths mapped under the caller's root). Returns the appended event count. */
export function appendTokenImport(
  append: Append,
  plan: ProjectionPlan,
  rootPath: string = THEME_ROOT,
): number {
  if (plan.events.length === 0) return 0;
  append('mark_open', rootPath, {});
  for (const event of plan.events) {
    const mapped = event.path.startsWith(THEME_ROOT)
      ? rootPath + event.path.slice(THEME_ROOT.length)
      : event.path;
    append('set', mapped, event.fields);
  }
  append('mark_close', rootPath, {});
  return plan.events.length + 2;
}

/** The registry-shaped importer (the wiring lane registers it by id). */
export const tokenImporter: Importer = {
  source: 'tokens',
  plan: planTokenImport,
  append: appendTokenImport,
};
