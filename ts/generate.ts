//! Client-side generator — transforms a natural language description into a
//! customized IR document. Two paths:
//!   1. Template matching + content filling (instant, no API call)
//!   2. LLM-powered generation via /api/generate (richer, uses Cerebras)
//! For Product Hunt: path 1 is the default demo path (zero latency, zero cost).

import type { IrApp, ChildEntry } from "./ir.ts";
import { parseIrApp } from "./ir-parse.ts";

export interface GeneratedApp {
  readonly name: string;
  readonly description: string;
  readonly app: IrApp;
  readonly template: string;
}

// --- template registry ----------------------------------------------------

interface TemplateEntry {
  readonly name: string;
  readonly keywords: ReadonlyArray<string>;
  readonly description: string;
}

const TEMPLATES: ReadonlyArray<TemplateEntry> = [
  { name: "todos", keywords: ["todo", "task", "list", "checklist", " productivity", "organize"], description: "A task tracker with add, complete, and delete" },
  { name: "gallery", keywords: ["gallery", "image", "photo", "portfolio", "picture", "art", "creative"], description: "An image gallery with grid layout" },
  { name: "split", keywords: ["pricing", "plan", "subscription", "tier", "payment", "b2b", "saas", "price"], description: "A pricing page with tiers" },
  { name: "menu", keywords: ["menu", "restaurant", "food", "dining", "eat", "cafe", "coffee"], description: "A restaurant menu with navigation" },
  { name: "queue", keywords: ["queue", "wait", "line", "reservation", "booking", "ticket"], description: "A queue management view" },
  { name: "tracker", keywords: ["track", "dashboard", "metric", "analytics", "data", "monitor", "stats"], description: "A metrics dashboard" },
  { name: "studio", keywords: ["studio", "portfolio", "creative", "design", "agency", "personal"], description: "A creative portfolio" },
  { name: "feed", keywords: ["feed", "social", "post", "blog", "news", "article", "timeline"], description: "A social feed" },
  { name: "stock", keywords: ["stock", "finance", "chart", "market", "invest", "crypto", "trading"], description: "A finance dashboard" },
  { name: "field", keywords: ["form", "survey", "input", "contact", "signup", "register", "field"], description: "A form with inputs" },
];

// --- keyword extraction ---------------------------------------------------

function extractKeywords(text: string): ReadonlyArray<string> {
  const lower = text.toLowerCase();
  const words = lower.split(/[\s,.\-!?]+/).filter((w) => w.length > 2);
  return words;
}

function scoreTemplate(template: TemplateEntry, keywords: ReadonlyArray<string>): number {
  let score = 0;
  const allText = keywords.join(" ");
  for (const kw of template.keywords) {
    if (allText.includes(kw)) score += 10;
  }
  for (const word of keywords) {
    for (const kw of template.keywords) {
      if (kw.includes(word) || word.includes(kw)) score += 3;
    }
  }
  return score;
}

function selectTemplate(description: string): string {
  const keywords = extractKeywords(description);
  let best = "todos";
  let bestScore = -1;
  for (const t of TEMPLATES) {
    const s = scoreTemplate(t, keywords);
    if (s > bestScore) {
      bestScore = s;
      best = t.name;
    }
  }
  return best;
}

// --- content customization ------------------------------------------------

function customizeTemplate(app: IrApp, description: string): IrApp {
  // Deep clone and customize based on description
  const desc = description.toLowerCase();

  // Customize root stack children
  const root = app.root.k;
  if (root.k !== "stack") return app;

  const customizedKids = root.kids.map((kid) => customizeNode(kid, desc));

  return {
    ...app,
    root: {
      ...app.root,
      k: { ...root, kids: customizedKids },
    },
  };
}

function customizeNode(child: ChildEntry, desc: string): ChildEntry {
  const k = child.k;

  if (k.k === "text") {
    // Customize text content based on description keywords
    let content = k.content;
    if (child.role === "head" || child.id === "head" || child.id === "title") {
      // Extract a heading from the description
      content = extractHeading(desc) || content;
    }
    return { ...child, k: { ...k, content } };
  }

  if (k.k === "stack" || k.k === "grid") {
    return {
      ...child,
      k: { ...k, kids: k.kids.map((kid) => customizeNode(kid, desc)) },
    };
  }

  if (k.k === "each") {
    return {
      ...child,
      k: { ...k, kids: k.kids.map((kid) => customizeNode(kid, desc)) },
    };
  }

  if (k.k === "screen") {
    return {
      ...child,
      k: { ...k, kids: k.kids.map((kid) => customizeNode(kid, desc)) },
    };
  }

  return child;
}

const FILLERS = new Set(["a", "an", "the", "my", "me", "i", "want", "need", "create", "build", "make", "app", "page", "site", "website", "application", "with", "and", "for", "that", "this"]);

function extractHeading(desc: string): string | null {
  // Remove common filler words and extract the core request
  const words = desc.split(/\s+/).filter((w) => !FILLERS.has(w.toLowerCase()));
  if (words.length === 0) return null;
  // Capitalize first letter of each word for a title
  return words.slice(0, 6).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

// --- public API -----------------------------------------------------------

const templateCache = new Map<string, string>();

async function loadTemplateJson(name: string): Promise<string> {
  const cached = templateCache.get(name);
  if (cached) return cached;
  const res = await fetch(`/ir/${name}.json`);
  if (!res.ok) throw new Error(`template ${name} not found: ${res.status}`);
  const json = await res.text();
  templateCache.set(name, json);
  return json;
}

/** Generate an IR app from a description using template matching + customization. */
export async function generateFromDescription(description: string): Promise<GeneratedApp> {
  const templateName = selectTemplate(description);
  const json = await loadTemplateJson(templateName);
  const app = parseIrApp(json);
  const customized = customizeTemplate(app, description);

  const template = TEMPLATES.find((t) => t.name === templateName);
  return {
    name: extractHeading(description) || template?.description || "Generated",
    description: template?.description || "A generated prototype",
    app: customized,
    template: templateName,
  };
}

/** Generate an IR app using the LLM backend (richer, but requires API). */
export async function generateWithLLM(description: string): Promise<GeneratedApp> {
  const res = await fetch("/api/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ description }),
  });
  if (!res.ok) {
    // Fall back to template matching
    return generateFromDescription(description);
  }
  const json = (await res.json()) as { ir: string; name: string };
  const app = parseIrApp(json.ir);
  return {
    name: json.name,
    description: description,
    app,
    template: "llm",
  };
}
