//! apps/rung-09/emit.ts — the rung-09 emit (openspec/changes/rung-09,
//! specs/roundtrip/spec.md §5). GIVEN a state carrying constraints, WHEN
//! `emitSolvedReactFiles` runs, THEN the emitted app renders the solved
//! geometry at its projection size deterministically (identical state ->
//! identical bytes) and the CSS it ships is derived from the solve, never
//! authored as a second layout definition. The emit is a pure projection of
//! the solve: the emitted body carries the solved widths and its document
//! identity only — no constraint field, no hidden layout tree. A projection
//! the solver refuses is refused by name (`RefusalError`), never guessed.

import type { State } from '../../ts/index.ts';
import { RefusalError } from '../../ts/index.ts';
import { solveLayout } from '../../ts/layout/solver.ts';

export interface EmittedFile {
  readonly path: string;
  readonly body: string;
}

/** Emits one JSX file per solved box: the solved geometry as inline style,
 * the box's document path as its identity, and nothing else. Deterministic:
 * identical state + width -> identical bytes, twice. */
export function emitSolvedReactFiles(state: State, root: string, width: number): readonly EmittedFile[] {
  const solved = solveLayout(state, width);
  if (solved.kind === 'refusal') {
    throw new RefusalError(solved.refusal);
  }
  const files: EmittedFile[] = [];
  for (const box of solved.boxes) {
    const index = box.path.slice(`${root}/box/`.length);
    files.push({
      path: `${box.path}.jsx`,
      body:
        `export const Box${index} = () => (\n` +
        `  <div data-path="${box.path}" style={{ width: ${box.w}, height: ${box.h}, top: ${box.y}, left: ${box.x} }} />\n` +
        `);\n`,
    });
  }
  return files;
}
