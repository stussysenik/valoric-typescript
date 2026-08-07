//! apps/launch-demo/shims/posix.ts — a browser-safe replacement for
//! node:path/posix (the emitter family imports dirname/relative for
//! import-path arithmetic). Semantics mirror node's: both sides resolve
//! against a virtual cwd, and a '..' segment pops one, clamped at the root —
//! so relative('a', '../b') yields '../../b' exactly as node computes it.

function resolveSegments(p: string): string[] {
  const segs: string[] = [];
  for (const part of p.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') segs.pop();
    else segs.push(part);
  }
  return segs;
}

export function dirname(p: string): string {
  const i = p.lastIndexOf('/');
  if (i === -1) return '.';
  if (i === 0) return '/';
  return p.slice(0, i);
}

export function relative(from: string, to: string): string {
  const f = resolveSegments(`x/${from}`);
  const t = resolveSegments(`x/${to}`);
  let common = 0;
  while (common < f.length && common < t.length && f[common] === t[common]) common += 1;
  const ups = f.length - common;
  const rest = t.slice(common);
  const parts = [...Array.from({ length: ups }, () => '..'), ...rest];
  return parts.length === 0 ? '.' : parts.join('/');
}
