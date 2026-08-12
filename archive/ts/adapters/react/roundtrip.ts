//! ts/adapters/react/roundtrip.ts — emit-react task 3: the release, as a function.
//!
//! Import a real page (read → plan → append through the registry, `w: "import"`),
//! edit it by all three verbs exactly as a person would (a Gesture drag, a wire, a
//! motion — all `w: "human"`), fold, and emit. The gate that closes the release lives
//! in ts/test.ts: the emitted files build and render headlessly with the three edits
//! visible in the DOM.

import { LogEngine, foldEvents } from '../../index.ts';
import type { Kind } from '../../index.ts';
import { Gesture } from '../../canvas/gesture.ts';
import { emitWireEvents } from '../../wiring/index.ts';
import { emitMotionEvent } from '../../motion/index.ts';
import { importSource } from '../registry.ts';
import { emitReactFiles } from './emit.ts';
import type { ReactRefusal, ReactSourceFile } from './model.ts';

export interface RoundTripEdits {
  readonly dragPath: string;
  readonly dragX: number;
  readonly dragY: number;
  readonly wireFrom: string;
  readonly wireTo: string;
  readonly motionTarget: string;
  readonly motionStart: number;
  readonly motionEnd: number;
  readonly motionDuration: number;
}

export interface RoundTripResult {
  readonly files: readonly ReactSourceFile[];
  readonly refusals: readonly ReactRefusal[];
  readonly eventCount: number;
  readonly log: string;
  readonly edits: RoundTripEdits;
}

const ROOT = 'react/root';

export function roundTripPage(source: string, rootPath = ROOT): RoundTripResult {
  const engine = new LogEngine();
  let t = 0;
  const appendFor = (w: 'import' | 'human') =>
    (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
      engine.append(t, w, kind, path, fields);
      t += 1;
    };

  const { refusals } = importSource(appendFor('import'), 'react', source, rootPath);

  const edits: RoundTripEdits = {
    dragPath: `${rootPath}/2/1`,
    dragX: 240,
    dragY: 320,
    wireFrom: `${rootPath}/1/0`,
    wireTo: `${rootPath}/2/0`,
    motionTarget: `${rootPath}/2/1`,
    motionStart: 0,
    motionEnd: 200,
    motionDuration: 300,
  };

  const human = appendFor('human');
  const gesture = new Gesture(human, (x, y) => ({ x, y }), () => {});
  gesture.down(edits.dragPath, 16, 232);
  gesture.move(edits.dragX, edits.dragY);
  gesture.up();
  emitWireEvents(human, edits.wireFrom, edits.wireTo);
  emitMotionEvent(human, edits.motionTarget, edits.motionStart, edits.motionEnd, edits.motionDuration);

  const log = engine.events();
  const files = emitReactFiles(foldEvents(log), rootPath);
  return { files, refusals, eventCount: engine.len(), log, edits };
}
