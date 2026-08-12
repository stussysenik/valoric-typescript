// The boundary parser (CLAUDE.md §4): utterance -> Intent(verb, args) from a
// closed vocabulary, or a named refusal. Downstream code never sees a raw
// string — this module is the only place the cast happens.

export type IntentVerb = 'verify' | 'deliver' | 'review' | 'promote' | 'status' | 'help';

export type Intent = Readonly<{ verb: IntentVerb; args: readonly string[] }>;

export type IntentRefusal = Readonly<{
  name: 'intents_unknown' | 'intents_ambiguous';
  reason: string;
  question: string;
}>;

export type ParseResult =
  | { kind: 'intent'; intent: Intent }
  | { kind: 'refusal'; refusal: IntentRefusal };

const VERB_BY_WORD: Readonly<Record<string, IntentVerb>> = {
  verify: 'verify',
  deliver: 'deliver',
  review: 'review',
  promote: 'promote',
  status: 'status',
  help: 'help',
};

const VOCABULARY = Object.keys(VERB_BY_WORD).join(', ');

// zero-arg verbs take nothing; the rest take one or more named arguments.
const ARITY: Readonly<Record<IntentVerb, 'zero' | 'one-or-more'>> = {
  verify: 'one-or-more',
  deliver: 'one-or-more',
  review: 'one-or-more',
  promote: 'one-or-more',
  status: 'zero',
  help: 'zero',
};

const ARG_QUESTION: Readonly<Record<IntentVerb, string>> = {
  verify: 'which gate?',
  deliver: 'deliver what?',
  review: 'review what?',
  promote: 'promote which change?',
  status: 'status takes no arguments',
  help: 'help takes no arguments',
};

export function parseUtterance(utterance: string): ParseResult {
  const trimmed = utterance.trim();
  if (trimmed === '') {
    return {
      kind: 'refusal',
      refusal: {
        name: 'intents_ambiguous',
        reason: 'empty utterance',
        question: 'what would you like to do?',
      },
    };
  }
  const [verbWord, ...args] = trimmed.split(/\s+/);
  const verb = VERB_BY_WORD[verbWord ?? ''];
  if (verb === undefined) {
    return {
      kind: 'refusal',
      refusal: {
        name: 'intents_unknown',
        reason: `'${verbWord}' is not a known intent`,
        question: `try one of: ${VOCABULARY}`,
      },
    };
  }
  if (ARITY[verb] === 'zero') {
    if (args.length > 0) {
      return {
        kind: 'refusal',
        refusal: {
          name: 'intents_ambiguous',
          reason: `'${verb}' takes no arguments, got: ${args.join(' ')}`,
          question: ARG_QUESTION[verb],
        },
      };
    }
    return { kind: 'intent', intent: { verb, args: [] } };
  }
  if (args.length === 0) {
    return {
      kind: 'refusal',
      refusal: {
        name: 'intents_ambiguous',
        reason: `'${verb}' needs an argument`,
        question: ARG_QUESTION[verb],
      },
    };
  }
  return { kind: 'intent', intent: { verb, args } };
}
