import type { Refusal } from '../index.ts';

export type TraceOutcome = 'accepted' | 'refused';

export interface TraceInput {
  readonly storyboard: string;
  readonly actionIndex: number;
  readonly window: string;
  readonly command: string;
  readonly events: string;
  readonly persistedBytes: string;
  readonly foldedState: string;
  readonly outcome: TraceOutcome;
}

export interface TraceEnvelope {
  readonly correlationId: string;
  readonly command: string;
  readonly window: string;
  readonly eventCount: number;
  readonly persistenceFingerprint: string;
  readonly foldFingerprint: string;
  readonly outcome: TraceOutcome;
  readonly refusal?: Refusal;
}

const encoder = new TextEncoder();
const FNV_OFFSET = 0xcbf2_9ce4_8422_2325n;
const FNV_PRIME = 0x0000_0100_0000_01b3n;
const MASK = (1n << 64n) - 1n;

function fingerprint(value: string): string {
  let hash = FNV_OFFSET;
  for (const byte of encoder.encode(value)) hash = ((hash ^ BigInt(byte)) * FNV_PRIME) & MASK;
  return hash.toString();
}

function eventCount(events: string): number {
  return events.split('\n').filter((line) => line !== '').length;
}

export function traceAction(input: TraceInput): TraceEnvelope {
  return {
    correlationId: `${input.storyboard}:${input.actionIndex}`,
    command: input.command,
    window: input.window,
    eventCount: eventCount(input.events),
    persistenceFingerprint: fingerprint(input.persistedBytes),
    foldFingerprint: fingerprint(input.foldedState),
    outcome: input.outcome,
  };
}

export function refusalTrace(input: TraceInput, refusal: Refusal): TraceEnvelope {
  return {
    ...traceAction({ ...input, events: '', persistedBytes: '', outcome: 'refused' }),
    refusal,
  };
}
