import * as fs from 'node:fs';
import { canonicalizeLog } from './index.ts';

/**
 * The file I/O seam (merge spec: the store is a pure core, I/O lives here).
 * `nodeLogIo` is the test seam; the Tauri app binds the same shape to Tauri's
 * fs. Read → core → canonical bytes → write: the core never touches a file.
 */
export interface LogIo {
  readFile(path: string): string;
  writeFile(path: string, contents: string): void;
}

export const nodeLogIo: LogIo = {
  readFile(path) {
    return fs.readFileSync(path, 'utf8');
  },
  writeFile(path, contents) {
    fs.writeFileSync(path, contents);
  },
};

/**
 * Read a log file through the core: bytes → parse (torn tail skipped) →
 * canonical NDJSON. The returned bytes are the canonical spelling of what is
 * on disk.
 */
export function readLogFile(path: string, io: LogIo = nodeLogIo): string {
  return canonicalizeLog(io.readFile(path));
}

/**
 * Write canonical NDJSON through the core: the bytes are validated and
 * re-canonicalized before they touch the file.
 */
export function writeLogFile(path: string, ndjson: string, io: LogIo = nodeLogIo): void {
  io.writeFile(path, canonicalizeLog(ndjson));
}
