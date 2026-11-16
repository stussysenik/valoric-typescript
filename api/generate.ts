//! LLM-powered generation endpoint. Takes a natural language description,
//! returns IR JSON. Uses Cerebras (fast, cheap) via the key in env.

interface GenerateRequest {
  readonly method?: string;
  readonly body?: { description?: string } | string;
}

interface GenerateResponse {
  status(code: number): GenerateResponse;
  json(payload: unknown): void;
}

interface GenerateEnv {
  CEREBRAS_API_KEY?: string;
}

const env = process.env as GenerateEnv;

const SYSTEM_PROMPT = `You are Valoric's generative engine. Convert a natural language description into a Valoric IR JSON document.

IR schema (compact JSON):
{
  "v": 0,
  "cells": [{ "id": "cell-id", "ty": "str", "init": "value" }],
  "edges": [{ "src": "cell-id", "fn": "id-str", "dst": "node-id", "slot": "text" }],
  "root": {
    "id": "root", "k": "stack", "dir": "v", "gap": "between-groups",
    "kids": [
      { "id": "head", "pos": "a0", "k": { "k": "text", "content": "Title" }, "role": "head" },
      { "id": "btn", "pos": "aG", "k": { "k": "button", "label": "Action", "act": { "a": "incr", "cell": "count" } } }
    ]
  }
}

Node kinds: stack, text, button, input, each, img, grid, screen, checkout.
Roles: head, sub, body, note, nav, item, media, val, none.
Gaps: micro, inline, within-group, group-pad, between-groups, between-sections, page.
Dirs: h, v. Cols: 2, 3, 4, 6.

Rules:
- Output ONLY valid JSON, no markdown, no commentary.
- Keep it under 8 nodes deep. Use stack/grid for layout, text for labels, button for actions.
- Every "button" needs an "act". Every "each" needs a "src" cell.
- Generate a focused, useful app: a restaurant menu, a todo list, a pricing page, etc.
- Match the description's intent precisely.`;

function parseDescription(request: GenerateRequest): string {
  const body = request.body;
  if (!body) return "";
  if (typeof body === "string") {
    try {
      const parsed = JSON.parse(body) as { description?: string };
      return parsed.description ?? "";
    } catch {
      return "";
    }
  }
  return body.description ?? "";
}

export default async function generate(
  request: GenerateRequest,
  response: GenerateResponse,
): Promise<void> {
  if (request.method !== "POST") {
    response.status(405).json({ message: "method_not_allowed" });
    return;
  }

  const description = parseDescription(request);
  if (description.trim().length === 0) {
    response.status(400).json({ message: "description_required" });
    return;
  }

  if (!env.CEREBRAS_API_KEY) {
    response.status(503).json({ message: "llm_not_configured" });
    return;
  }

  try {
    const res = await fetch("https://api.cerebras.ai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.CEREBRAS_API_KEY}`,
      },
      body: JSON.stringify({
        model: "llama3.1-8b",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: description },
        ],
        max_tokens: 2048,
        temperature: 0.3,
      }),
    });

    if (!res.ok) {
      response.status(502).json({ message: "llm_error", status: res.status });
      return;
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content ?? "";

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      response.status(502).json({ message: "llm_no_json" });
      return;
    }

    JSON.parse(jsonMatch[0]) as { v?: number; root?: unknown };

    response.status(200).json({ ir: jsonMatch[0], name: description.slice(0, 40) });
  } catch (err) {
    response.status(500).json({ message: "generation_failed", error: String(err) });
  }
}
