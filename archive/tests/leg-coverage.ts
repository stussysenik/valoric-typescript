//! tests/leg-coverage.ts — the leg-coverage drift report (lane 08). Reads
//! verify.sh's own text against the test-harness inventory: a leg script
//! the inventory carries and verify.sh runs is `wired`; one it carries and
//! verify.sh does not run is `unwired` — listed, never hidden (CLAUDE.md §5:
//! a gate prints what it did not prove). The register reads this report
//! beside a fold; the dispatcher routes unwired legs to PM-01 (PROTOCOL §3).
//!
//! Usage: node --experimental-strip-types tests/leg-coverage.ts

import { readFileSync } from 'node:fs';
import { inventory, type InventoryRow } from './inventory.ts';

/** The pure report: verify.sh's text + the inventory rows in, deterministic
 * bytes out. A leg is wired when verify.sh names its path; every leg the
 * inventory carries is reported exactly once. */
export function coverageReport(verifyText: string, rows: readonly InventoryRow[]): string {
  const legs = rows
    .filter((row) => row.leg === 'leg')
    .map((row) => row.file)
    .toSorted();
  const lines: string[] = [];
  for (const file of legs) {
    const wired = verifyText.includes(file);
    lines.push(`${wired ? 'wired' : 'unwired'}: ${file}`);
  }
  lines.push(`legs: ${legs.length}`);
  lines.push(`unwired: ${legs.filter((file) => !verifyText.includes(file)).length}`);
  return `${lines.join('\n')}\n`;
}

export function coverage(): string {
  return coverageReport(readFileSync(new URL('../verify.sh', import.meta.url), 'utf8'), inventory());
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.stdout.write(coverage());
}

/** A fixture report the gate pins: two legs, one wired, one not. */
export function fixtureReport(): string {
  return coverageReport(
    'run bash apps/rung-05/leg.sh',
    [
      { leg: 'leg', file: 'apps/rung-05/leg.sh' },
      { leg: 'leg', file: 'apps/rung-09/leg.sh' },
    ],
  );
}
