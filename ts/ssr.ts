//! SSR emitter — renders folded state to static HTML for SEO.
//! Search engines can crawl this output. The IR describes complete documents;
//! the SSR emitter walks the tree and produces semantic HTML with meta tags,
//! JSON-LD structured data, and a sitemap. No JavaScript required to read the
//! content.

import type { State } from "./types.ts";

export interface SSROptions {
  readonly title: string;
  readonly description?: string;
  readonly url?: string;
  readonly theme?: "light" | "dark";
}

/** Escape HTML entities to prevent XSS in SSR output. */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Infer a human-readable label from a path. */
function labelFromPath(path: string): string {
  const parts = path.split("/");
  const last = parts[parts.length - 1]!;
  return last.replace(/_/g, " ").replace(/-/g, " ");
}

/** Render a single node to HTML. */
function renderNodeHtml(path: string, fields: Readonly<Record<string, number>>): string {
  const label = escapeHtml(labelFromPath(path));
  const style: string[] = [];

  // Position and size from integer fields
  if (fields.x !== undefined) style.push(`left:${fields.x}px`);
  if (fields.y !== undefined) style.push(`top:${fields.y}px`);
  if (fields.w !== undefined) style.push(`width:${fields.w}px`);
  if (fields.h !== undefined) style.push(`height:${fields.h}px`);

  const styleAttr = style.length > 0 ? ` style="${style.join(";")}"` : "";

  // Determine semantic role from fields
  const role = fields.role ?? 0;
  const tag = role === 1 ? "h1" : role === 2 ? "h2" : role === 3 ? "button" : "div";

  return `<${tag}${styleAttr} data-path="${escapeHtml(path)}">${label}</${tag}>`;
}

/** Render the full folded state to a static HTML document. */
export function renderToHtml(state: State, options: SSROptions): string {
  const nodes = Object.entries(state).map(([path, fields]) => renderNodeHtml(path, fields));

  const metaTags = [
    `<title>${escapeHtml(options.title)}</title>`,
    `<meta name="description" content="${escapeHtml(options.description ?? options.title)}" />`,
    `<meta property="og:title" content="${escapeHtml(options.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(options.description ?? options.title)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];

  if (options.url) {
    metaTags.push(`<meta property="og:url" content="${escapeHtml(options.url)}" />`);
    metaTags.push(`<link rel="canonical" href="${escapeHtml(options.url)}" />`);
  }

  const jsonLd = options.url
    ? `<script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: options.title,
        description: options.description,
        url: options.url,
      })}</script>`
    : "";

  return `<!DOCTYPE html>
<html lang="en"${options.theme === "dark" ? ' class="dark"' : ""}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  ${metaTags.join("\n  ")}
  ${jsonLd}
  <style>
    *,*::before,*::after{box-sizing:border-box}
    body{margin:0;font-family:system-ui,sans-serif;padding:2rem;background:#fafafa;color:#1a1a1a}
    .dark{background:#0a0a0a;color:#fafafa}
    [data-path]{position:absolute}
    h1{font-size:2rem;margin:0 0 1rem}
    h2{font-size:1.5rem;margin:0 0 0.75rem}
    button{padding:0.5rem 1rem;border:none;border-radius:4px;background:#4f46e5;color:#fff;cursor:pointer}
  </style>
</head>
<body>
  <main>
${nodes.map((n) => `    ${n}`).join("\n")}
  </main>
</body>
</html>`;
}

/** Generate a sitemap entry for a URL. */
export function sitemapEntry(url: string, lastmod?: string): string {
  return `  <url>
    <loc>${escapeHtml(url)}</loc>
    ${lastmod ? `<lastmod>${lastmod}</lastmod>` : ""}
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
}

/** Generate a full sitemap from URLs. */
export function renderSitemap(urls: ReadonlyArray<{ url: string; lastmod?: string }>): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => sitemapEntry(u.url, u.lastmod)).join("\n")}
</urlset>`;
}
