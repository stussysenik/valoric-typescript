//! tests/inventory.ts — the test-harness inventory (lane 08 first slice,
//! never run until this session). A deterministic, dependency-free walk of
//! every gate surface in the tree: core native + wasm tests, TS seam tests,
//! rung app tests, server tests, and the rung leg scripts verify.sh wires.
//! Same tree → same bytes, twice (the gate proves it). The inventory is the
//! board's answer to "which tests exist and where" — the register and the
//! dispatcher read it instead of guessing.
//!
//! Usage: node --experimental-strip-types tests/inventory.ts
//!
//! Legs (the names verify.sh prints):
//! - core-native: core/tests/*.rs        (cargo test -p valoric-core)
//! - core-wasm:   core/tests/*.rs        (wasm-pack test --node, same files)
//! - ts-seam:     ts/test-*.ts           (node --test, the TS leg)
//! - app:         apps/*/test*.ts        (the rung/app-local gates)
//! - server:      server/tests/*.rs      (cargo test -p valoric-relay)
//! - leg:         apps/*/leg.sh          (the PM-01-wired rung legs)

import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;

export interface InventoryRow {
  readonly leg: string;
  readonly file: string;
}

/** All test files and leg scripts, sorted — the inventory's byte order. */
export function inventory(): readonly InventoryRow[] {
  const rows: InventoryRow[] = [];

  const coreTests = join(root, 'core', 'tests');
  if (existsSync(coreTests)) {
    for (const file of readdirSync(coreTests).filter((f) => f.endsWith('.rs')).toSorted()) {
      rows.push({ leg: 'core-native', file: `core/tests/${file}` });
      rows.push({ leg: 'core-wasm', file: `core/tests/${file}` });
    }
  }

  const tsDir = join(root, 'ts');
  if (existsSync(tsDir)) {
    for (const file of readdirSync(tsDir).filter((f) => f.startsWith('test-') && f.endsWith('.ts')).toSorted()) {
      rows.push({ leg: 'ts-seam', file: `ts/${file}` });
    }
  }

  const serverTests = join(root, 'server', 'tests');
  if (existsSync(serverTests)) {
    for (const file of readdirSync(serverTests).filter((f) => f.endsWith('.rs')).toSorted()) {
      rows.push({ leg: 'server', file: `server/tests/${file}` });
    }
  }

  const apps = join(root, 'apps');
  if (existsSync(apps)) {
    for (const app of readdirSync(apps).toSorted()) {
      const appDir = join(apps, app);
      if (!existsSync(join(appDir, 'package.json')) && existsSync(appDir)) {
        for (const file of readdirSync(appDir).filter((f) => f.startsWith('test') && f.endsWith('.ts')).toSorted()) {
          rows.push({ leg: 'app', file: `apps/${app}/${file}` });
        }
        if (existsSync(join(appDir, 'leg.sh'))) {
          rows.push({ leg: 'leg', file: `apps/${app}/leg.sh` });
        }
      }
    }
  }

  return rows;
}

/** The serialized inventory — the deterministic bytes the gate pins. */
export function render(rows: readonly InventoryRow[]): string {
  const byLeg = new Map<string, string[]>();
  for (const row of rows) {
    const files = byLeg.get(row.leg) ?? [];
    files.push(row.file);
    byLeg.set(row.leg, files);
  }
  const lines: string[] = [];
  for (const leg of [...byLeg.keys()].toSorted()) {
    lines.push(`${leg}: ${byLeg.get(leg)!.length}`);
    for (const file of byLeg.get(leg)!.toSorted()) {
      lines.push(`  ${file}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

/** One-line leg counts — what the register prints beside a fold. */
export function legCounts(rows: readonly InventoryRow[]): string {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.leg, (counts.get(row.leg) ?? 0) + 1);
  return [...counts.keys()]
    .toSorted()
    .map((leg) => `${leg}=${counts.get(leg)}`)
    .join(' ');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.stdout.write(render(inventory()));
}

/** The inventory's own fixture: a synthetic tree snapshot the gate asserts
 * against, so the inventory's shape is pinned without the live tree. */
export function fixture(): string {
  return render([
    { leg: 'core-native', file: 'core/tests/grammar.rs' },
    { leg: 'core-wasm', file: 'core/tests/grammar.rs' },
    { leg: 'ts-seam', file: 'ts/test-convergence.ts' },
    { leg: 'app', file: 'apps/rung-08/test.ts' },
    { leg: 'leg', file: 'apps/rung-08/leg.sh' },
  ]);
}
