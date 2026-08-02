import type { FlutterSourceFile } from './model.ts';

export interface ParsedFlutterResult {
  readonly paths: readonly string[];
  readonly wires: readonly { readonly from: string; readonly to: string }[];
  readonly motions: readonly { readonly target: string; readonly start: number; readonly end: number; readonly duration: number }[];
  readonly styles: readonly { 
    readonly path: string; 
    readonly left?: number; 
    readonly top?: number; 
    readonly width?: number; 
    readonly height?: number;
  }[];
}

export function parseEmittedFlutter(files: readonly FlutterSourceFile[]): ParsedFlutterResult {
  const paths: string[] = [];
  const wires: { from: string; to: string }[] = [];
  const motions: { target: string; start: number; end: number; duration: number }[] = [];
  const styles: { path: string; left?: number; top?: number; width?: number; height?: number }[] = [];

  for (const file of files) {
    const content = file.body;

    // Extract data-path from comment: // data-path="flutter/root"
    const pathMatch = content.match(/\/\/ data-path="([^"]+)"/);
    if (!pathMatch) continue;
    const path = pathMatch[1]!;
    paths.push(path);

    // Extract data-wire from comment: // data-wire="from->to"
    const wireMatch = content.match(/\/\/ data-wire="([^"]+)"/);
    if (wireMatch) {
      const wire = wireMatch[1]!;
      const cleanWire = wire.startsWith('wire:') ? wire.slice(5) : wire;
      const parts = cleanWire.split('->');
      if (parts.length >= 2) {
        wires.push({ from: parts[0]!, to: parts[1]! });
      }
    }

    // Extract data-motion from comment: // data-motion="start:0,end:100,duration:500"
    const motionMatch = content.match(/\/\/ data-motion="([^"]+)"/);
    if (motionMatch) {
      const motion = motionMatch[1]!;
      const motionParts = motion.split(',').map((p) => p.trim());
      const motionObj: Record<string, string> = {};
      for (const part of motionParts) {
        const [key, value] = part.split(':').map((s) => s.trim());
        if (key && value) {
          motionObj[key] = value;
        }
      }
      if (motionObj['start'] && motionObj['end'] && motionObj['duration']) {
        motions.push({
          target: path,
          start: Number(motionObj['start']),
          end: Number(motionObj['end']),
          duration: Number(motionObj['duration']),
        });
      }
    }

    // Extract geometry from Positioned(left: 0.0, top: 0.0, width: 800.0, height: 48.0)
    // or Container(width: 800.0, height: 600.0)
    const styleObj: Record<string, number> = {};
    
    // Scan for Positioned or Container block inside this file
    const positionedMatch = content.match(/Positioned\s*\(([\s\S]+?)\)/);
    const containerMatch = content.match(/Container\s*\(([\s\S]+?)\)/);
    
    const matchContent = positionedMatch ? positionedMatch[1]! : (containerMatch ? containerMatch[1]! : '');
    if (matchContent) {
      const parts = matchContent.split(',').map((p) => p.trim());
      for (const part of parts) {
        const colonIndex = part.indexOf(':');
        if (colonIndex === -1) continue;
        const key = part.slice(0, colonIndex).trim();
        const valueStr = part.slice(colonIndex + 1).trim();
        
        // Remove trailing .0 and convert to number
        const value = Number(valueStr.replace(/\.0$/, '').replace(/['"]/g, ''));
        if (key && !isNaN(value)) {
          styleObj[key] = value;
        }
      }
    }

    const styleItem: { path: string; left?: number; top?: number; width?: number; height?: number } = { path };
    if (styleObj['left'] !== undefined) styleItem.left = styleObj['left'];
    if (styleObj['top'] !== undefined) styleItem.top = styleObj['top'];
    if (styleObj['width'] !== undefined) styleItem.width = styleObj['width'];
    if (styleObj['height'] !== undefined) styleItem.height = styleObj['height'];
    
    styles.push(styleItem);
  }

  return { paths, wires, motions, styles };
}

export function hasPath(result: ParsedFlutterResult, path: string): boolean {
  return result.paths.includes(path);
}

export function hasWire(result: ParsedFlutterResult, fromPath: string, toPath: string): boolean {
  return result.wires.some((w) => w.from === fromPath && w.to === toPath);
}

export function hasMotion(result: ParsedFlutterResult, _target: string, start: number, end: number, duration: number): boolean {
  return result.motions.some((m) => 
    m.start === start &&
    m.end === end &&
    m.duration === duration
  );
}

export function hasStyle(result: ParsedFlutterResult, path: string, style: Record<string, number>): boolean {
  const elementStyle = result.styles.find((s) => s.path === path);
  if (!elementStyle) return false;

  for (const [key, expectedValue] of Object.entries(style)) {
    const actualValue = elementStyle[key as keyof typeof elementStyle];
    if (actualValue === undefined || actualValue !== expectedValue) {
      return false;
    }
  }

  return true;
}
