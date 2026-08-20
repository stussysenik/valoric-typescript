//! Minimal AI backend for the Valoric web MVP.
//! Provides /api/chat (Cerebras AI with system prompt) and /api/projects CRUD.
//! Dependency-free: uses Node.js built-in http + fetch.

import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const PORT = Number(process.env.PORT ?? 3001);
const CEREBRAS_API_KEY = process.env.CEREBRAS_API_KEY ?? "";
const CEREBRAS_MODEL = process.env.CEREBRAS_MODEL ?? "gpt-oss-120b";
const CEREBRAS_URL = "https://api.cerebras.ai/v1/chat/completions";
const STORE_DIR = resolve(ROOT, "backend", ".store");
const STORE_FILE = resolve(STORE_DIR, "projects.json");

// --- system prompt --------------------------------------------------------
// The AI generates a project description as JSON. The frontend renders it.
const SYSTEM_PROMPT = `You are a project generator for Valoric. Given a user description, generate a JSON object describing a project structure.

The response MUST be valid JSON in this exact shape:
{
  "name": "Project Name",
  "description": "One-line description",
  "nodes": [
    { "id": "title", "kind": "text", "content": "Title text" },
    { "id": "subtitle", "kind": "text", "content": "Subtitle" },
    { "id": "cta", "kind": "button", "label": "Call to action" }
  ]
}

Supported node kinds: text, button, input, img, stack, grid.
- text: { "id": "...", "kind": "text", "content": "..." }
- button: { "id": "...", "kind": "button", "label": "..." }
- input: { "id": "...", "kind": "input", "placeholder": "..." }
- img: { "id": "...", "kind": "img", "src": "...", "alt": "..." }
- stack: { "id": "...", "kind": "stack", "children": [ ...nodes ] }
- grid: { "id": "...", "kind": "grid", "cols": 3, "children": [ ...nodes ] }

Respond with ONLY the JSON, no explanation, no markdown.`;

// --- store ----------------------------------------------------------------

function ensureStore() {
  if (!existsSync(STORE_DIR)) mkdirSync(STORE_DIR, { recursive: true });
  if (!existsSync(STORE_FILE)) writeFileSync(STORE_FILE, "{}");
}

interface ProjectEntry {
  id: string;
  name: string;
  data: unknown;
  updatedAt: number;
}
interface SessionStore {
  [sessionId: string]: {
    [projectId: string]: ProjectEntry;
  };
}

function readStore(): SessionStore {
  ensureStore();
  try {
    return JSON.parse(readFileSync(STORE_FILE, "utf-8"));
  } catch {
    return {};
  }
}

function getSessionProjects(sessionId: string): ProjectEntry[] {
  const store = readStore();
  const session = store[sessionId];
  if (!session) return [];
  return Object.values(session).sort((a, b) => b.updatedAt - a.updatedAt);
}

function writeStore(store: Record<string, unknown>) {
  ensureStore();
  writeFileSync(STORE_FILE, JSON.stringify(store, null, 2));
}

// --- helpers --------------------------------------------------------------

function sendJSON(res: any, status: number, body: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Session-Id",
  });
  res.end(JSON.stringify(body));
}

function getSessionId(req: any): string {
  return req.headers["x-session-id"] || "anonymous";
}

function readBody(req: any): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk: string) => (data += chunk));
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

// --- AI call --------------------------------------------------------------

async function callCerebras(messages: Array<{ role: string; content: string }>): Promise<string> {
  if (!CEREBRAS_API_KEY) {
    return "⚠ CEREBRAS_API_KEY is not configured on the backend.";
  }

  const res = await fetch(CEREBRAS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${CEREBRAS_API_KEY}`,
    },
    body: JSON.stringify({
      model: CEREBRAS_MODEL,
      messages,
      stream: false,
      max_tokens: 1024,
      temperature: 0.7,
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Cerebras API ${res.status}: ${text.slice(0, 200)}`);
  }

  const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  return json.choices?.[0]?.message?.content ?? "No response";
}

// --- routes ---------------------------------------------------------------

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);

  // CORS preflight
  if (req.method === "OPTIONS") {
    return sendJSON(res, 204, {});
  }

  try {
    // --- chat ---
    if (url.pathname === "/api/chat" && req.method === "POST") {
      const body = JSON.parse(await readBody(req)) as { message?: string; history?: Array<{ role: string; content: string }> };
      const message = body.message?.trim();
      if (!message) return sendJSON(res, 400, { error: "message required" });

      const history = body.history ?? [];
      const messages = [
        { role: "system", content: SYSTEM_PROMPT },
        ...history.map((h) => ({ role: h.role, content: h.content })),
        { role: "user", content: message },
      ];

      const content = await callCerebras(messages);
      return sendJSON(res, 200, { content });
    }

    // --- projects: list ---
    if (url.pathname === "/api/projects" && req.method === "GET") {
      const sessionId = getSessionId(req);
      const projects = getSessionProjects(sessionId);
      return sendJSON(res, 200, { projects });
    }

    // --- projects: create/update ---
    if (url.pathname === "/api/projects" && req.method === "POST") {
      const body = JSON.parse(await readBody(req)) as { id?: string; name?: string; data?: unknown };
      const sessionId = getSessionId(req);
      const id = body.id ?? randomUUID();
      const store = readStore();
      if (!store[sessionId]) store[sessionId] = {};
      store[sessionId][id] = { id, name: body.name ?? "Untitled", data: body.data ?? {}, updatedAt: Date.now() };
      writeStore(store);
      return sendJSON(res, 200, { id, name: store[sessionId][id]!.name });
    }

    // --- projects: get ---
    const projectMatch = url.pathname.match(/^\/api\/projects\/([\w-]+)$/);
    if (projectMatch && req.method === "GET") {
      const sessionId = getSessionId(req);
      const store = readStore();
      const project = store[sessionId]?.[projectMatch[1]!];
      if (!project) return sendJSON(res, 404, { error: "not found" });
      return sendJSON(res, 200, project);
    }

    // --- projects: delete ---
    if (projectMatch && req.method === "DELETE") {
      const sessionId = getSessionId(req);
      const store = readStore();
      if (store[sessionId]) delete store[sessionId][projectMatch[1]!];
      writeStore(store);
      return sendJSON(res, 200, { ok: true });
    }

    // --- health ---
    if (url.pathname === "/health") {
      return sendJSON(res, 200, { status: "ok", key: CEREBRAS_API_KEY ? "set" : "unset" });
    }

    return sendJSON(res, 404, { error: "not found" });
  } catch (err) {
    console.error("[backend] error:", err);
    return sendJSON(res, 500, { error: err instanceof Error ? err.message : String(err) });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[backend] listening on http://127.0.0.1:${PORT}`);
  console.log(`[backend] CEREBRAS_API_KEY: ${CEREBRAS_API_KEY ? "set" : "unset"}`);
  console.log(`[backend] CEREBRAS_MODEL: ${CEREBRAS_MODEL}`);
});
