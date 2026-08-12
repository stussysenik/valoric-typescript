//! apps/rung-14/document.ts — the venue-14 (CAD/BIM) document
//! (openspec/changes/venues, specs/cad/spec.md §2). Geometry and constraint
//! nodes are ordinary document data: the rung-09 constraint matrices
//! (equal/proportional/min-max) EXTENDED to points and edges — the extension
//! is the documented decision of this change (venues tasks.md 14.3), never a
//! silent schema drift. Points carry the geometry fields (x/y/z) plus the
//! matrix fields (eq/prop/min/max); edges reference point indices
//! numerically (the rung-09 `eq: 3` pattern). A geometry node outside the
//! extended set refuses `venue14_geometry_kind`; a constraint the solver
//! cannot express — an unknown constraint field, or a dangling reference —
//! refuses `rung09_constraint_kind` (shared law). No parallel model exists
//! in this lane (venue14_second_model refused by construction).

import type { LogEngine, Refusal } from '../../ts/canvas/binding.ts';

/** The venue's root — the document every import writes and every viewport
 * projects. */
export const ROOT = 'rung14';

/** The geometry namespaces: points and edges (the extended set). */
export const POINT_NS = `${ROOT}/geometry/point`;
export const EDGE_NS = `${ROOT}/geometry/edge`;

/** The extended node kinds. A node under the venue that is neither a point
 * nor an edge — `rung14/geometry/mesh/1` — is outside the set
 * (`venue14_geometry_kind`). */
export const GEOMETRY_KINDS = ['point', 'edge'] as const;

/** The extended constraint matrices (rung-09 law, extended): a point may
 * carry `eq` (equal to another point's solved position), `prop` (a
 * proportional share of the projection), `min`/`max` (bounds). The solver
 * expresses exactly these. */
export const CONSTRAINT_FIELDS = ['eq', 'prop', 'min', 'max'] as const;

/** The closed field set of the venue's nodes: geometry fields plus the
 * matrix fields plus the tag. Any other field on a venue node — `tension`,
 * `spring`, `twist` — is a constraint the solver cannot express
 * (`rung09_constraint_kind`, shared law). */
export const CLOSED_FIELDS = ['tag', 'x', 'y', 'z', 'w', 'h', ...CONSTRAINT_FIELDS, 'from', 'to'] as const;

/** The rung's named refusal paths, kept as a closed list for REFUSALS.md. */
export const REFUSAL_NAMES = [
  'venue14_unmappable_construct',
  'venue14_geometry_kind',
  'rung09_constraint_kind',
  'venue14_second_model',
  'venue14_viewport_mutation',
] as const;

/** The seam's judgment of one state against the extended set. */
export function gateGeometry(
  state: Readonly<Record<string, Readonly<Record<string, number>>>>,
): Refusal | null {
  for (const path of Object.keys(state).toSorted()) {
    const fields = state[path] ?? {};
    if (path === ROOT) {
      for (const field of Object.keys(fields)) {
        if (field !== 'tag') return { rule: 'venue14_geometry_kind', path };
      }
      continue;
    }
    if (!path.startsWith(`${ROOT}/`)) return { rule: 'venue14_geometry_kind', path };
    const rest = path.slice(`${ROOT}/`.length);
    if (rest.startsWith('geometry/')) {
      const seg = rest.slice('geometry/'.length);
      const slash = seg.indexOf('/');
      const kind = slash < 0 ? seg : seg.slice(0, slash);
      if (!(GEOMETRY_KINDS as readonly string[]).includes(kind)) {
        return { rule: 'venue14_geometry_kind', path };
      }
      const index = slash < 0 ? '' : seg.slice(slash + 1);
      if (index.length === 0 || index.includes('/')) return { rule: 'venue14_geometry_kind', path };
      for (const field of Object.keys(fields)) {
        if (!(CLOSED_FIELDS as readonly string[]).includes(field)) {
          return { rule: 'rung09_constraint_kind', path };
        }
      }
      if (kind === 'edge') {
        const from = fields['from'];
        const to = fields['to'];
        if (from === undefined || to === undefined) {
          return { rule: 'rung09_constraint_kind', path };
        }
        if (state[`${POINT_NS}/${from}`] === undefined || state[`${POINT_NS}/${to}`] === undefined) {
          return { rule: 'rung09_constraint_kind', path };
        }
      }
      if (kind === 'point') {
        for (const field of CONSTRAINT_FIELDS) {
          if (field === 'min' || field === 'max') continue;
          const target = fields[field];
          if (target !== undefined && state[`${POINT_NS}/${target}`] === undefined) {
            return { rule: 'rung09_constraint_kind', path };
          }
        }
      }
      continue;
    }
    return { rule: 'venue14_geometry_kind', path };
  }
  return null;
}

/** One import write: a document path and its fields, in import order. */
export interface ImportWrite {
  readonly path: string;
  readonly fields: Readonly<Record<string, number>>;
}

/** ONE gesture importing a CAD document: the root, then the writes in
 * import order — the same verbs a point-verb edit uses, `w:"import"`. */
export function journalImport(engine: LogEngine, t: number, writes: readonly ImportWrite[]): void {
  engine.append(t, 'import', 'mark_open', 'doc', {});
  engine.append(t, 'import', 'set', ROOT, { tag: 0 });
  for (const write of writes) {
    engine.append(t, 'import', 'set', write.path, write.fields);
  }
  engine.append(t, 'import', 'mark_close', 'doc', {});
}

/** The frozen clean STEP fixture (the first rung shape — the subset the
 * import lane speaks; a real STEP corpus stays NOT PROVEN). */
export const STEP_FIXTURE = `ISO-10303-21;
DATA;
#1=POINT(10,20);
#2=POINT(210,20);
#3=LINE(#1,#2);
#4=POINT(10,120);
#5=LINE(#1,#4);
#6=EQUALS(#4,#2);
#7=PROPORTION(#4,2);
#8=LIMITS(#4,0,240);
ENDSEC;
END-ISO-10303-21;
`;

/** The frozen clean DWG fixture (the first rung shape). */
export const DWG_FIXTURE = `POINT 1 10 20
POINT 2 210 20
LINE 3 1 2
POINT 4 10 120
EQUALS 4 2
PROPORTION 4 2
LIMITS 4 0 240
`;

/** A STEP stream carrying a construct with no document node (BSPLINE is not
 * in the extended set) — `venue14_unmappable_construct`, zero bytes. */
export const STEP_UNMAPPABLE_FIXTURE = `ISO-10303-21;
DATA;
#1=POINT(10,20);
#2=BSPLINE(1,2,3);
ENDSEC;
END-ISO-10303-21;
`;

/** A STEP stream with a duplicate entity id — the stream cannot map to a
 * document (`venue14_unmappable_construct`: nothing guessed). */
export const STEP_DUPLICATE_FIXTURE = `ISO-10303-21;
DATA;
#1=POINT(10,20);
#1=POINT(30,40);
ENDSEC;
END-ISO-10303-21;
`;

/** A geometry node outside the extended set — `venue14_geometry_kind`. */
export const GEOMETRY_KIND_FIXTURE = `POINT 1 10 20
MESH 2 1 2 3
`;

/** A constraint the solver cannot express — `rung09_constraint_kind`
 * (shared law). */
export const CONSTRAINT_FIXTURE = `POINT 1 10 20
POINT 2 210 20
TENSION 1 5
`;

/** A dangling reference — an edge to a point that does not exist
 * (`rung09_constraint_kind`: the solver cannot express it). */
export const DANGLING_FIXTURE = `POINT 1 10 20
LINE 2 1 99
`;
