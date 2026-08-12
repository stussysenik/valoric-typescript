//! apps/rung-13/surface.ts — the venue-13 intent surface (openspec/changes/
//! venues, specs/apple/spec.md §1/§3). The surface is a PURE projection of the
//! folded state: it reads fields through the typed seam, holds no parallel
//! document, and names its arguments by document path. The emitted metadata is
//! the data the OS speaks — intent definitions out, events in; no Swift
//! tooling is written from this repo (T1; T24 extended). Deterministic:
//! identical state -> identical bytes, twice. Every construct the surface
//! cannot express is refused by name, zero bytes — the document stays valid
//! and replayable (venue13_second_model is refused by construction: this file
//! never folds and never stores a state copy).

import type { Refusal, State } from '../../ts/index.ts';
import { ACTION_NS, ARG_NS, EDIT_NS, INTENT_NS, ROOT, TARGETS } from './document.ts';

/** One argument of the emitted metadata: its name (the drawn field), the
 * document path it is drawn from, and its folded value. The slot it fills
 * on the declaration is carried for deterministic ordering only. */
export interface IntentArg {
  readonly slot: number;
  readonly name: string;
  readonly path: string;
  readonly value: number;
}

/** One result edit of the emitted metadata: the target document path and the
 * declared field edits. */
export interface IntentEdit {
  readonly path: string;
  readonly edits: Readonly<Record<string, number>>;
}

/** One emitted intent: its slug, the declared action name (resolved from the
 * declared set), its registered target, its arguments, and its result. */
export interface EmittedIntent {
  readonly slug: string;
  readonly action: string;
  readonly target: string;
  readonly args: readonly IntentArg[];
  readonly result: readonly IntentEdit[];
}

/** The whole emitted surface: the venue, the registered target names, and
 * the intents the folded document declares. */
export interface IntentSurface {
  readonly venue: string;
  readonly registered_targets: readonly string[];
  readonly intents: readonly EmittedIntent[];
}

/** The seam's judgment of one intent declaration's parts. */
interface Declaration {
  readonly slug: string;
  readonly node: Readonly<Record<string, number>>;
}

/** The action-code resolution: the declared set as code -> name, built from
 * the `venue13/action/<name>` nodes (names sorted; a duplicate code resolves
 * to the first name — deterministic, documented). */
function declaredActions(state: State): Readonly<Record<number, string>> {
  const byCode: Record<number, string> = {};
  for (const path of Object.keys(state).toSorted()) {
    if (!path.startsWith(`${ACTION_NS}/`)) continue;
    const name = path.slice(`${ACTION_NS}/`.length);
    if (name.length === 0 || name.includes('/')) continue;
    const code = state[path]?.['code'];
    if (code === undefined || byCode[code] !== undefined) continue;
    byCode[code] = name;
  }
  return byCode;
}

/** The intent declarations, sorted by slug — the surface's deterministic
 * iteration order. The namespace prefix is checked before the slice, so a
 * node outside the intent namespace (an action node, a shape) can never be
 * misread as a declaration. */
function declarations(state: State): readonly Declaration[] {
  const out: Declaration[] = [];
  for (const path of Object.keys(state).toSorted()) {
    if (!path.startsWith(`${INTENT_NS}/`)) continue;
    const rest = path.slice(`${INTENT_NS}/`.length);
    if (rest.length === 0 || rest.includes('/')) continue;
    const node = state[path];
    if (node !== undefined) out.push({ slug: rest, node });
  }
  return out;
}

/** The parts of one intent node's subtree. */
function partsOf(state: State, slug: string): {
  readonly args: readonly string[];
  readonly edits: readonly string[];
} {
  const prefix = `${INTENT_NS}/${slug}/`;
  const args: string[] = [];
  const edits: string[] = [];
  for (const path of Object.keys(state)) {
    if (!path.startsWith(prefix)) continue;
    const rest = path.slice(prefix.length);
    if (rest.startsWith(`${ARG_NS}/`)) args.push(path);
    else if (rest.startsWith(`${EDIT_NS}/`)) edits.push(path);
  }
  return { args: args.toSorted(), edits: edits.toSorted() };
}

/** The target document path a part node (arg/edit) names — the remainder of
 *  its own path after the namespace segment; null when it names none. An
 *  arg part carries its slot before the target (`arg/<slot>/<target>`), so
 *  the slot is stripped here — the same shape the emit parses. */
function partTarget(state: State, path: string, ns: string): string | null {
  const idx = path.indexOf(`/${ns}/`);
  let target = idx < 0 ? '' : path.slice(idx + ns.length + 2);
  if (ns === ARG_NS) {
    const slotEnd = target.indexOf('/');
    if (slotEnd < 0) return null;
    target = target.slice(slotEnd + 1);
  }
  if (target.length === 0 || state[target] === undefined) return null;
  return target;
}

/** The surface gate: every intent declaration is document data, its action
 * is in the declared set, its arguments are document paths, and its target
 * is registered. Refusals are named and byte-neutral — the gate never
 * appends and never mutates. */
export function gateIntentDocument(state: State): Refusal | null {
  for (const path of Object.keys(state).toSorted()) {
    if (!path.startsWith(`${INTENT_NS}/`)) continue;
    const rest = path.slice(`${INTENT_NS}/`.length);
    const segments = rest.split('/');
    const isDecl = segments.length === 1 && state[path] !== undefined;
    const isArg = segments.length >= 3 && segments[1] === ARG_NS;
    const isEdit = segments.length >= 2 && segments[1] === EDIT_NS;
    if (!isDecl && !isArg && !isEdit) {
      return { rule: 'venue13_intent_not_document_data', path };
    }
  }

  const actions = declaredActions(state);
  for (const decl of declarations(state)) {
    const action = decl.node['action'];
    if (action === undefined || actions[action] === undefined) {
      return { rule: 'venue13_unknown_action', path: `${INTENT_NS}/${decl.slug}` };
    }
    const target = decl.node['target'];
    if (target === undefined || target < 0 || target >= TARGETS.length) {
      return { rule: 'unregistered_source', path: `${INTENT_NS}/${decl.slug}` };
    }
    for (const argPath of partsOf(state, decl.slug).args) {
      const targetPath = partTarget(state, argPath, ARG_NS);
      if (targetPath === null) return { rule: 'venue13_intent_arg_not_path', path: argPath };
      for (const field of Object.keys(state[argPath] ?? {}).toSorted()) {
        if (state[targetPath]?.[field] === undefined) {
          return { rule: 'venue13_intent_arg_not_path', path: argPath };
        }
      }
    }
    for (const editPath of partsOf(state, decl.slug).edits) {
      if (partTarget(state, editPath, EDIT_NS) === null) {
        return { rule: 'venue13_intent_not_document_data', path: editPath };
      }
    }
  }
  return null;
}

/** The emitted intent metadata: a deterministic projection of the folded
 * state. Intents sorted by slug, arguments by slot, edits by target path,
 * fields sorted by name — identical state, identical bytes, twice. The
 * surface holds no second model: every value is a fresh read of the fold. */
export function emitIntentSurface(state: State): IntentSurface {
  const actions = declaredActions(state);
  const intents: EmittedIntent[] = declarations(state).map((decl) => {
    const args: IntentArg[] = [];
    for (const argPath of partsOf(state, decl.slug).args) {
      const idx = argPath.indexOf(`/${ARG_NS}/`);
      const rest = argPath.slice(idx + ARG_NS.length + 2);
      const slotEnd = rest.indexOf('/');
      const slot = Number(rest.slice(0, slotEnd));
      const target = rest.slice(slotEnd + 1);
      for (const name of Object.keys(state[argPath] ?? {}).toSorted()) {
        args.push({ slot, name, path: target, value: state[target]?.[name] ?? 0 });
      }
    }
    args.sort((a, b) => a.slot - b.slot || a.name.localeCompare(b.name));
    const result: IntentEdit[] = partsOf(state, decl.slug).edits.map((editPath) => {
      const idx = editPath.indexOf(`/${EDIT_NS}/`);
      const target = editPath.slice(idx + EDIT_NS.length + 2);
      const edits: Record<string, number> = {};
      for (const field of Object.keys(state[editPath] ?? {}).toSorted()) {
        edits[field] = state[editPath]![field] ?? 0;
      }
      return { path: target, edits };
    });
    return {
      slug: decl.slug,
      action: actions[decl.node['action']] ?? decl.slug,
      target: TARGETS[decl.node['target']] ?? 'unknown',
      args,
      result,
    };
  });
  return { venue: ROOT, registered_targets: [...TARGETS], intents };
}
