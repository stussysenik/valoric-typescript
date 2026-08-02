export interface ReactStyle {
  readonly x?: number;
  readonly y?: number;
  readonly w?: number;
  readonly h?: number;
  readonly left?: number;
  readonly top?: number;
  readonly width?: number;
  readonly height?: number;
}

export interface ReactComponentType {
  readonly name: string;
  readonly hooks?: readonly string[];
}

export interface ReactElementNode {
  readonly type: string | ReactComponentType;
  readonly props?: Readonly<Record<string, unknown>>;
  readonly children?: readonly ReactNode[];
}

export interface ReactTextNode {
  readonly text: string;
}

export type ReactNode =
  | ReactElementNode
  | ReactTextNode
  | readonly ReactNode[]
  | null
  | undefined
  | boolean;

import type { ProjectionEvent, Refusal } from '../contract.ts';

// The React adapter's plan is the contract's projection — same shape, no conversion.
export type ReactImportEvent = ProjectionEvent;
export type ReactRefusal = Refusal;

export interface ReactImportPlan {
  readonly events: readonly ReactImportEvent[];
  readonly refusals: readonly ReactRefusal[];
}

export interface ReactSourceFile {
  readonly path: string;
  readonly body: string;
}
