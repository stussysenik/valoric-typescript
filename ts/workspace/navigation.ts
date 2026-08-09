import type { PageKind } from './statechart.ts';

const PAGES: readonly PageKind[] = ['design', 'logic', 'motion'];

export function nextPage(page: PageKind, direction: -1 | 1): PageKind {
  const index = PAGES.indexOf(page);
  return PAGES[(index + direction + PAGES.length) % PAGES.length] ?? page;
}

export function nextSelection(
  rows: readonly string[],
  selected: string | null,
  direction: -1 | 1,
): string | null {
  if (rows.length === 0) return null;
  const index = selected === null ? (direction > 0 ? -1 : 0) : rows.indexOf(selected);
  const next = Math.min(rows.length - 1, Math.max(0, index + direction));
  return rows[next] ?? null;
}
