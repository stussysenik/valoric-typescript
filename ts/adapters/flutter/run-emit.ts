import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { LogEngine, foldEvents } from '../../index.ts';
import type { Kind } from '../../index.ts';
import { Gesture } from '../../canvas/gesture.ts';
import { emitWireEvents } from '../../wiring/index.ts';
import { emitMotionEvent } from '../../motion/index.ts';
import { importSource } from '../registry.ts';
import { emitFlutterFiles } from './emit.ts';

const ROOT = 'flutter/root';

function main() {
  const source = readFileSync(new URL('../../adapters/react/fixtures/page.tsx', import.meta.url), 'utf-8');
  
  const engine = new LogEngine();
  let t = 0;
  const append = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'import', kind, path, fields);
    t += 1;
  };

  // 1. Import
  importSource(append, 'react', source, ROOT);

  // 2. Edits
  const edits = {
    dragPath: `${ROOT}/2/1`,
    dragX: 240,
    dragY: 320,
    wireFrom: `${ROOT}/1/0`,
    wireTo: `${ROOT}/2/0`,
    motionTarget: `${ROOT}/2/1`,
    motionStart: 0,
    motionEnd: 200,
    motionDuration: 300,
  };

  const human = (kind: Kind, path: string, fields: Readonly<Record<string, number>>): void => {
    engine.append(t, 'human', kind, path, fields);
    t += 1;
  };

  const gesture = new Gesture(human, (x, y) => ({ x, y }), () => {});
  gesture.down(edits.dragPath, 16, 232);
  gesture.move(edits.dragX, edits.dragY);
  gesture.up();
  emitWireEvents(human, edits.wireFrom, edits.wireTo);
  emitMotionEvent(human, edits.motionTarget, edits.motionStart, edits.motionEnd, edits.motionDuration);

  // 3. Fold and Emit
  const log = engine.events();
  console.log("Log events length:", log.trim().split('\n').filter(Boolean).length);
  const state = foldEvents(log);
  console.log("State keys:", Object.keys(state));
  const files = emitFlutterFiles(state, ROOT);

  // Write to dist/flutter
  const outDir = './dist/flutter';
  mkdirSync(join(outDir, 'lib'), { recursive: true });

  for (const file of files) {
    // Strip "flutter/" prefix and write to dist/flutter/lib
    const relativePath = file.path.startsWith('flutter/') ? file.path.slice(8) : file.path;
    const dest = join(outDir, 'lib', relativePath);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, file.body, 'utf-8');
  }

  // Write pubspec.yaml
  const pubspec = `name: valoric_flutter_emit
description: Emitted Flutter application.
version: 1.0.0+1
environment:
  sdk: '>=3.0.0 <4.0.0'
dependencies:
  flutter:
    sdk: flutter
`;
  writeFileSync(join(outDir, 'pubspec.yaml'), pubspec, 'utf-8');

  // Write main.dart
  const mainDart = `import 'package:flutter/material.dart';
import 'root.dart';

void main() {
  runApp(const MaterialApp(
    home: Scaffold(
      body: FlutterRoot(),
    ),
  ));
}
`;
  writeFileSync(join(outDir, 'lib', 'main.dart'), mainDart, 'utf-8');

  console.log(`Successfully emitted ${files.length} Flutter files to ${outDir}`);
}

main();
