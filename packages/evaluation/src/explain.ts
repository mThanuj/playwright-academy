import type { ResultError, SandboxOutcome } from '@academy/shared';

type Rule = { name: string; pattern: RegExp; explain: (m: RegExpMatchArray) => string };

const RULES: Rule[] = [
  {
    name: 'ReferenceError',
    pattern: /^(.+) is not defined$/,
    explain: (m) =>
      `JavaScript doesn't know anything called \`${m[1]}\`. If you meant text, put it in quotes, like "${m[1]}". ` +
      `Otherwise check the spelling and capital letters: \`console\` and \`Console\` are different names to JavaScript.`,
  },
  {
    name: 'SyntaxError',
    pattern: /missing \) after argument list/,
    explain: () =>
      'A bracket `(` was opened but never closed with `)`, or a quote or comma is missing between values. ' +
      'Look at the line shown and count your brackets and quotes.',
  },
  {
    name: 'SyntaxError',
    pattern: /Unexpected end of input/,
    explain: () =>
      'JavaScript reached the end of your code while something was still open: a `(`, `{`, `[` or a quote was never closed.',
  },
  {
    name: 'SyntaxError',
    pattern: /Invalid or unexpected token/,
    explain: () =>
      'JavaScript found a character it does not understand. This is usually a quote that was opened but not closed, ' +
      'or "curly" quotes (“like this”) copied from a document. Use straight quotes: " or \'.',
  },
  {
    name: 'SyntaxError',
    pattern: /Unexpected (identifier|string|number)/,
    explain: () =>
      'Two values or words are next to each other with nothing joining them. You may be missing a comma, a `+`, or a quote.',
  },
  {
    name: 'SyntaxError',
    pattern: /^Unexpected token '(.+)'$/,
    explain: (m) =>
      `JavaScript found \`${m[1]}\` where it did not expect it. This usually means an extra or misplaced bracket or symbol. ` +
      'Look at the line shown: every `(` needs exactly one `)`, and every `{` exactly one `}`.',
  },
  {
    name: 'TypeError',
    pattern: /^(.+) is not a function$/,
    explain: (m) =>
      `You tried to run \`${m[1]}\` as a function, but it isn't one. Check the spelling, for example \`console.log\`.`,
  },
  {
    name: 'EvalError',
    pattern: /Code generation from strings/,
    explain: () =>
      '`eval` and `new Function` are switched off in the academy sandbox for safety. Write the code directly instead.',
  },
];

export function explainError(name: string, message: string): string {
  for (const rule of RULES) {
    if (rule.name !== name) continue;
    const match = message.match(rule.pattern);
    if (match) return rule.explain(match);
  }
  return (
    `JavaScript stopped with a ${name}: "${message}". Read the message carefully and look at the line number shown. ` +
    'The error name tells you the kind of problem; the message tells you what JavaScript was doing.'
  );
}

export function explainSandboxOutcome(outcome: SandboxOutcome, timeoutMs = 3000): ResultError[] {
  const seconds = Math.round(timeoutMs / 1000);
  switch (outcome.kind) {
    case 'ok':
      return [];
    case 'syntax-error':
    case 'runtime-error': {
      const e = outcome.error ?? { name: 'Error', message: 'Unknown error' };
      const base = {
        kind: outcome.kind,
        message: `${e.name}: ${e.message}`,
        explanation: explainError(e.name, e.message),
      };
      return [e.line === undefined ? base : { ...base, line: e.line }];
    }
    case 'timeout':
      return [
        {
          kind: 'timeout',
          message: `Your program ran for more than ${seconds} seconds and was stopped.`,
          explanation: `Programs in the academy are stopped after ${seconds} seconds. This usually means a loop that never ends, or a timer (setInterval) that is never cleared.`,
        },
      ];
    case 'memory-limit':
      return [
        {
          kind: 'memory-limit',
          message: 'Your program used too much memory and was stopped.',
          explanation:
            'Your program filled up the memory the academy allows. This usually happens when a loop keeps creating data forever. Check that your loops have a way to finish.',
        },
      ];
    case 'output-limit':
      return [
        {
          kind: 'output-limit',
          message: 'Your program printed too much text and was stopped.',
          explanation:
            'Your program printed more than the academy can show. A console.log inside a loop that never ends is the usual cause.',
        },
      ];
    case 'internal-error':
      return [
        {
          kind: 'internal-error',
          message: outcome.internalMessage ?? 'The sandbox failed.',
          explanation:
            'This problem was not caused by your code. Try again; if it keeps happening, restart the academy (stop it with Ctrl+C and run npm start again).',
        },
      ];
  }
}
