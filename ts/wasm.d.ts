//! Type declarations for the wasm-bindgen glue served from /public/wasm/.
//! Mirrors core/pkg-web/valoric_core.d.ts — kept local so the surface never
//! reaches into the build output for types. The browser glue is loaded by URL
//! (see kernel.ts); this file is its type face.

export class HistoryEngine {
  free(): void;
  [Symbol.dispose](): void;
  branch(): string;
  can_redo(): boolean;
  can_undo(): boolean;
  commit(name: string, op_json: string): void;
  redo(): string;
  state(): string;
  state_at(head: string): string;
  undo(): string;
}

export class LogEngine {
  free(): void;
  [Symbol.dispose](): void;
  append(t: bigint, w: string, kind: string, path: string, fields: string): number;
  events(): string;
  is_empty(): boolean;
  len(): number;
}

export function fold_events(log_str: string): string;
export function coalesce_events(log_str: string): string;
export function canonicalize_log(log_str: string): string;
export function merge_events(a: string, b: string): string;
export function relay_sync(cache: string, client: string): string;
export function eval_at(state_json: string, path: string, clock: bigint): bigint;
export function invert_op(op_json: string): string;
export function apply_op_to_state(state_json: string, op_json: string): string;
export function hash_op(op_json: string): string;
export function validate_op_against_state(state_json: string, op_json: string): void;
export function validate_state(state_json: string): string;
export function analyze_events(log_str: string): string;

/** The default export: the async init that fetches + instantiates the .wasm. */
export default function init(): Promise<void>;
