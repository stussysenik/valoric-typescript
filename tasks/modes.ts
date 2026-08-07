export const MODE_NAMES = ['plan', 'build', 'autoresearch', 'ralph', 'agent', 'parallel', 'concurrent'] as const;
export type ModeName = (typeof MODE_NAMES)[number];

export type ModeProfile = Readonly<{
  name: ModeName;
  purpose: string;
  loss: readonly string[];
  writes: string;
  stop: string;
}>;

const PROFILES: Readonly<Record<ModeName, ModeProfile>> = {
  plan: { name: 'plan', purpose: 'turn intent into one falsifiable vertical slice', loss: ['wrong problem', 'scope drift', 'unmeasurable success'], writes: 'specs and plan only', stop: 'the slice has an owner, gate, refusal cases, and dependency order' },
  build: { name: 'build', purpose: 'ship one smallest correct slice', loss: ['regression', 'unnamed refusal', 'unverified behavior'], writes: 'owned implementation paths only', stop: 'the declared gate is green or the slice is explicitly refused' },
  autoresearch: { name: 'autoresearch', purpose: 'run hypothesis -> experiment -> measurement -> update', loss: ['false hypothesis', 'weak measurement', 'optimizing a proxy'], writes: 'experiment, evidence, and the smallest proven improvement', stop: 'the hypothesis is supported, falsified, or the budget is exhausted' },
  ralph: { name: 'ralph', purpose: 'repeat bounded build loops against the next loss', loss: ['repeating failure', 'context drift', 'infinite work'], writes: 'one checkpointed slice per iteration', stop: 'gate green, blocker, user decision, or iteration budget exhausted' },
  agent: { name: 'agent', purpose: 'execute one owned dossier slice', loss: ['ownership collision', 'reading too broadly', 'hidden scope'], writes: 'dossier-owned paths only', stop: 'one slice closes or records an ownership refusal' },
  parallel: { name: 'parallel', purpose: 'fan out independent slices behind contracts', loss: ['duplicate work', 'overlapping writes', 'dependency cycle'], writes: 'disjoint owned paths after contract validation', stop: 'all ready slices close or the board becomes unsafe' },
  concurrent: { name: 'concurrent', purpose: 'coordinate simultaneous work on one document', loss: ['lost update', 'duplicate append', 'non-convergent state'], writes: 'append-only events through the shared seam; serialize shared files', stop: 'merge/replay proof is green or concurrency is refused by name' },
};

export function modeProfile(name: string): ModeProfile {
  const profile = PROFILES[name as ModeName];
  if (profile === undefined) throw new Error(`unknown mode: ${name}; choose ${MODE_NAMES.join(', ')}`);
  return profile;
}

export function renderModePrompt(name: string, request: string): string {
  const profile = modeProfile(name);
  return [
    `MODE: ${profile.name}`,
    `PURPOSE: ${profile.purpose}`,
    `REQUEST: ${request.trim() || '(missing; infer only from the repository, do not invent a user)'}`,
    'DISTILL: state the user, desired outcome, current pain, constraints, artifact, approval boundary, and return trigger.',
    `LOSS FUNCTIONS: ${profile.loss.join('; ')}`,
    'LOSS DISCOVERY: derive any new failure modes from the request, repository, user behavior, and economics; add the strongest one to the report before acting.',
    `WRITE POLICY: ${profile.writes}`,
    'EXECUTE: strongest objection -> falsifiable hypothesis -> red repro/gate -> smallest action -> verify -> private critic pass.',
    `STOP: ${profile.stop}`,
    'REPORT: VERDICT | USER OUTCOME | ACTIONS TAKEN | EVIDENCE | COST/RISK | NOT PROVEN | NEXT ACTION',
  ].join('\n');
}
