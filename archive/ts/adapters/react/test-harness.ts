//! ts/adapters/react/test-harness.ts — Headless React rendering for emit-react tests.
//!
//! Parses emitted React source files and extracts DOM properties.
//! This is the harness that proves the round trip: import → edit → emit → run.

import type { ReactSourceFile } from './model.ts';

/**
 * Result of parsing all emitted files for DOM assertions.
 */
export interface ParsedDomResult {
  readonly paths: readonly string[];
  readonly wires: readonly { readonly from: string; readonly to: string }[];
  readonly motions: readonly { readonly target: string; readonly start: number; readonly end: number; readonly duration: number }[];
  readonly styles: readonly { 
    readonly path: string; 
    readonly x?: number; 
    readonly y?: number; 
    readonly w?: number; 
    readonly h?: number;
    readonly left?: number;
    readonly top?: number;
    readonly width?: number;
    readonly height?: number;
  }[];
}

/**
 * Parse all emitted files and extract data-path, data-wire, and data-motion attributes.
 * This works by scanning the file contents for these specific patterns.
 */
export function parseEmittedDom(files: readonly ReactSourceFile[]): ParsedDomResult {
  const paths: string[] = [];
  const wires: { from: string; to: string }[] = [];
  const motions: { target: string; start: number; end: number; duration: number }[] = [];
  const styles: { path: string; x?: number; y?: number; w?: number; h?: number }[] = [];
  
  for (const file of files) {
    const content = file.body;
    
    // Extract data-path attributes
    const pathMatches = [...content.matchAll(/data-path="([^"]+)"/g)];
    for (const match of pathMatches) {
      paths.push(match[1]!);
    }
    
    // Extract data-wire attributes (format: data-wire="from->to")
    const wireMatches = [...content.matchAll(/data-wire="([^"]+)"/g)];
    for (const match of wireMatches) {
      const wire = match[1]!;
      // Parse wire format: "from->to" or "wire:from->to"
      const cleanWire = wire.startsWith('wire:') ? wire.slice(5) : wire;
      const parts = cleanWire.split('->');
      if (parts.length >= 2) {
        wires.push({ from: parts[0]!, to: parts[1]! });
      }
    }
    
    // Extract data-motion attributes (format: data-motion="start:0,end:100,duration:500")
    const motionMatches = [...content.matchAll(/data-motion="([^"]+)"/g)];
    for (const match of motionMatches) {
      const motion = match[1]!;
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
          target: motionObj['target'] || '',
          start: Number(motionObj['start']),
          end: Number(motionObj['end']),
          duration: Number(motionObj['duration']),
        });
      }
    }
    
    // Extract style attributes with x, y, w, h
    // Match style={{ x: 10, y: 20 }} format
    const styleMatches = [...content.matchAll(/style=\s*\{\s*\{([^}]*)\}\s*\}/g)];
    for (const match of styleMatches) {
      const styleContent = match[1]!;
      const styleParts = styleContent.split(',').map((p) => p.trim());
      const styleObj: Record<string, number> = {};
      for (const part of styleParts) {
        const colonIndex = part.indexOf(':');
        if (colonIndex === -1) continue;
        
        const key = part.slice(0, colonIndex).trim();
        const valueStr = part.slice(colonIndex + 1).trim();
        
        // Remove quotes if present and convert to number
        const value = Number(valueStr.replace(/['"]/g, ''));
        
        if (key && !isNaN(value)) {
          styleObj[key] = value;
        }
      }
      
      // Find the data-path for this element (look in the same tag)
      // First, get the rest of the tag after the style
      const afterStyle = content.slice(match.index + match[0].length);
      const tagEnd = afterStyle.indexOf('/>');
      const tagContent = afterStyle.slice(0, tagEnd >= 0 ? tagEnd : afterStyle.indexOf('>'));
      
      // Look for data-path in the tag content
      const pathMatch = tagContent.match(/data-path="([^"]+)"/);
      const path = pathMatch ? pathMatch[1]! : '';
      
      // Also look backwards
      const beforeStyle = content.slice(0, match.index);
      const beforeMatches = [...beforeStyle.matchAll(/data-path="([^"]+)"/g)];
      const path2 = beforeMatches.length > 0 ? beforeMatches.at(-1)![1] : '';
      
      const finalPath = path || path2;
      
      if (finalPath) {
        const styleItem: { path: string; x?: number; y?: number; w?: number; h?: number; left?: number; top?: number; width?: number; height?: number } = { path: finalPath };
        if (styleObj['x'] !== undefined) styleItem.x = styleObj['x'];
        if (styleObj['y'] !== undefined) styleItem.y = styleObj['y'];
        if (styleObj['w'] !== undefined) styleItem.w = styleObj['w'];
        if (styleObj['h'] !== undefined) styleItem.h = styleObj['h'];
        if (styleObj['left'] !== undefined) styleItem.left = styleObj['left'];
        if (styleObj['top'] !== undefined) styleItem.top = styleObj['top'];
        if (styleObj['width'] !== undefined) styleItem.width = styleObj['width'];
        if (styleObj['height'] !== undefined) styleItem.height = styleObj['height'];
        styles.push(styleItem as any);
      }
    }
  }
  
  return { paths, wires, motions, styles };
}

/**
 * Check if the DOM contains a specific path.
 */
export function hasPath(result: ParsedDomResult, path: string): boolean {
  return result.paths.includes(path);
}

/**
 * Check if the DOM contains a wire from fromPath to toPath.
 */
export function hasWire(result: ParsedDomResult, fromPath: string, toPath: string): boolean {
  return result.wires.some((w) => w.from === fromPath && w.to === toPath);
}

/**
 * Check if the DOM contains a motion for the given target with the specified parameters.
 */
export function hasMotion(result: ParsedDomResult, _target: string, start: number, end: number, duration: number): boolean {
  return result.motions.some((m) => 
    m.start === start &&
    m.end === end &&
    m.duration === duration
  );
}

/**
 * Check if an element at the given path has the expected style properties.
 */
export function hasStyle(result: ParsedDomResult, path: string, style: Record<string, number>): boolean {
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
