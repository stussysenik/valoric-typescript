//! The thinking-decision MCP server: the decision frameworks in
//! ts/thinking/decide.ts exposed as tools. This file is transport only —
//! every framework's mechanics live in the library and its gate. Run with
//! `node --experimental-strip-types mcp/thinking-decision/server.ts`.

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import {
  parseDecision,
  inversion,
  secondOrder,
  premortem,
  expectedValue,
  regretMinimization,
  opportunityCost,
  calibrate,
  firstPrinciples,
  recencyCheck,
  type Decision,
  type EvRow,
  type FactEntry,
} from '../../ts/thinking/decide.ts';

const server = new Server(
  { name: 'thinking-decision', version: '1.0.0' },
  { capabilities: { tools: {} } },
);

function json(value: unknown): { content: { type: 'text'; text: string }[] } {
  return { content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] };
}

function decisionOf(input: unknown): Decision | { refusal: string } {
  const parsed = parseDecision(input);
  return 'refusal' in parsed ? { refusal: parsed.refusal } : parsed;
}

const decisionSchema = {
  type: 'object',
  description: 'The decision under test: statement, reversibility, stakes, confidence, deadline, assumptions, alternatives.',
  properties: {
    statement: { type: 'string' },
    reversibility: { type: 'string', enum: ['reversible', 'one-way'] },
    stakes: { type: 'string', enum: ['low', 'medium', 'high'] },
    confidence: { type: 'number' },
    deadline: { type: 'string' },
    assumptions: { type: 'array', items: { type: 'string' } },
    alternatives: { type: 'array', items: { type: 'string' } },
  },
};

interface ToolDef {
  readonly description: string;
  readonly inputSchema: object;
  readonly handler: (args: Record<string, unknown>) => unknown;
}

const tools = new Map<string, ToolDef>();

function tool(name: string, description: string, inputSchema: object, handler: (args: Record<string, unknown>) => unknown) {
  tools.set(name, { description, inputSchema, handler });
}

tool('decide.inversion', 'Name what would guarantee failure of the decision, then the safeguard that refuses each failure mode.', { decision: decisionSchema }, (a) => {
  const d = decisionOf(a.decision);
  return 'refusal' in d ? d : inversion(d);
});

tool('decide.second_order', 'The immediate consequences, the downstream consequences, and the surprise nobody budgets.', { decision: decisionSchema }, (a) => {
  const d = decisionOf(a.decision);
  return 'refusal' in d ? d : secondOrder(d);
});

tool('decide.premortem', 'Assume the decision already failed; write the obituary and name the causes.', { decision: decisionSchema }, (a) => {
  const d = decisionOf(a.decision);
  return 'refusal' in d ? d : premortem(d);
});

tool('decide.ev', 'Expected value on integer math. Rows: outcome, probability (sum must be 100), value. Verdict: pursue / skip / test.', {
  rows: { type: 'array', items: { type: 'object' } },
}, (a) => expectedValue((Array.isArray(a.rows) ? a.rows : []) as unknown as EvRow[]));

tool('decide.regret', 'Regret minimization: which act do you wish you had taken, at eighty.', { decision: decisionSchema }, (a) => {
  const d = decisionOf(a.decision);
  return 'refusal' in d ? d : regretMinimization(d);
});

tool('decide.opportunity', 'Opportunity cost: what the decision spends, in days, off the next ten changes.', {
  decision: decisionSchema,
  sacrifice: { type: 'string' },
  velocityDays: { type: 'number' },
}, (a) => {
  const d = decisionOf(a.decision);
  return 'refusal' in d ? d : opportunityCost(d, String(a.sacrifice ?? ''), Number(a.velocityDays ?? 0));
});

tool('decide.calibrate', 'A claim, a calibrated probability (clamped 0-100), the evidence, and the updates that would move it.', {
  decision: decisionSchema,
  claim: { type: 'string' },
  probability: { type: 'number' },
}, (a) => {
  const d = decisionOf(a.decision);
  return 'refusal' in d ? d : calibrate(d, String(a.claim ?? ''), Number(a.probability ?? 0));
});

tool('decide.first_principles', 'Decompose the decision to its fundamentals, then rebuild the claim from them.', {
  decision: decisionSchema,
  fundamentals: { type: 'array', items: { type: 'string' } },
}, (a) => {
  const d = decisionOf(a.decision);
  if ('refusal' in d) return d;
  return firstPrinciples(d, (Array.isArray(a.fundamentals) ? a.fundamentals : []).map(String));
});

tool('decide.recency', 'The recency read: rules never decay; information has a half-life; stale information is not evidence. Pass today explicitly for determinism.', {
  entries: { type: 'array', items: { type: 'object' } },
  today: { type: 'string' },
}, (a) => recencyCheck((Array.isArray(a.entries) ? a.entries : []) as unknown as FactEntry[], String(a.today ?? '')));

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [...tools.entries()].map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })),
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const t = tools.get(req.params.name);
  if (t === undefined) throw new Error(`unknown tool: ${req.params.name}`);
  return json(t.handler((req.params.arguments ?? {}) as Record<string, unknown>));
});

const transport = new StdioServerTransport();
await server.connect(transport);
