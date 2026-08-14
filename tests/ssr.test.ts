//! SSR emitter tests — renders folded state to static HTML for SEO.
//! Search engines can crawl this output. Produces semantic HTML with meta
//! tags, JSON-LD structured data, and proper escaping.
import { describe, it, expect } from "vitest";
import { renderToHtml, renderSitemap } from "../ts/ssr.ts";
import type { State } from "../ts/types.ts";

describe("renderToHtml", () => {
  it("renders a valid HTML document", () => {
    const state: State = { "box": { x: 100, y: 200, w: 50, h: 50 } };
    const html = renderToHtml(state, { title: "Test App" });
    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("<title>Test App</title>");
    expect(html).toContain("</html>");
  });

  it("includes meta tags for SEO", () => {
    const html = renderToHtml({}, { title: "My App", description: "A test application" });
    expect(html).toContain('<meta name="description" content="A test application" />');
    expect(html).toContain('<meta property="og:title" content="My App" />');
    expect(html).toContain('<meta property="og:description" content="A test application" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it("includes canonical URL when provided", () => {
    const html = renderToHtml({}, { title: "Test", url: "https://example.com/app" });
    expect(html).toContain('<link rel="canonical" href="https://example.com/app" />');
    expect(html).toContain('<meta property="og:url" content="https://example.com/app" />');
  });

  it("includes JSON-LD structured data when URL is provided", () => {
    const html = renderToHtml({}, { title: "Test", url: "https://example.com" });
    expect(html).toContain('script type="application/ld+json"');
    expect(html).toContain('"@type":"WebApplication"');
  });

  it("does NOT include JSON-LD when no URL", () => {
    const html = renderToHtml({}, { title: "Test" });
    expect(html).not.toContain("application/ld+json");
  });

  it("renders data-path attributes for each node", () => {
    const state: State = { "header": { x: 0, y: 0 }, "footer": { x: 0, y: 500 } };
    const html = renderToHtml(state, { title: "Test" });
    expect(html).toContain('data-path="header"');
    expect(html).toContain('data-path="footer"');
  });

  it("escapes HTML entities to prevent XSS", () => {
    const state: State = { "<script>alert(1)</script>": { x: 0 } };
    const html = renderToHtml(state, { title: "Test" });
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("applies dark theme class when specified", () => {
    const html = renderToHtml({}, { title: "Test", theme: "dark" });
    expect(html).toContain('class="dark"');
  });

  it("renders inline styles from integer fields", () => {
    const state: State = { "box": { x: 100, y: 200, w: 50, h: 50 } };
    const html = renderToHtml(state, { title: "Test" });
    expect(html).toContain("left:100px");
    expect(html).toContain("top:200px");
    expect(html).toContain("width:50px");
    expect(html).toContain("height:50px");
  });
});

describe("renderSitemap", () => {
  it("renders a valid sitemap", () => {
    const xml = renderSitemap([{ url: "https://example.com/app" }]);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain("<urlset");
    expect(xml).toContain("<loc>https://example.com/app</loc>");
  });

  it("includes lastmod when provided", () => {
    const xml = renderSitemap([{ url: "https://example.com/app", lastmod: "2026-08-14" }]);
    expect(xml).toContain("<lastmod>2026-08-14</lastmod>");
  });

  it("renders multiple URLs", () => {
    const xml = renderSitemap([
      { url: "https://example.com/a" },
      { url: "https://example.com/b" },
    ]);
    expect(xml).toContain("<loc>https://example.com/a</loc>");
    expect(xml).toContain("<loc>https://example.com/b</loc>");
  });
});
