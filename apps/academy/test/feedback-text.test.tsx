// Feedback strings are written with `code spans`. These tests build their fixtures by calling the
// real evaluation functions (see real-results.ts), so the strings cannot drift from what the server
// sends, and they check that the UI shows them as code (no raw backticks) without ever treating
// learner output as HTML.
import { explainError } from '@academy/evaluation';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/api/client.ts';
import { FeedbackText, splitCodeSpans } from '../src/components/FeedbackText.tsx';
import { ResultPanel } from '../src/components/exercise/ResultPanel.tsx';
import { RunOutput } from '../src/components/exercise/RunOutput.tsx';
import { ErrorState } from '../src/components/States.tsx';
import { AssessmentResultView } from '../src/pages/assessment/AssessmentResultView.tsx';
import { codeResult, quizResult, syntaxErrors } from './real-results.ts';

const html = (el: React.ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);
const text = (s: string) => renderToStaticMarkup(<FeedbackText>{s}</FeedbackText>);

describe('splitCodeSpans', () => {
  it('splits text around balanced code spans', () => {
    expect(splitCodeSpans('Expected `a` but got `b`.')).toEqual([
      { code: false, text: 'Expected ' },
      { code: true, text: 'a' },
      { code: false, text: ' but got ' },
      { code: true, text: 'b' },
      { code: false, text: '.' },
    ]);
  });
  it('returns one plain part when there is no code span', () => {
    expect(splitCodeSpans('Nothing special.')).toEqual([{ code: false, text: 'Nothing special.' }]);
    expect(splitCodeSpans('')).toEqual([]);
  });
  it('keeps an unbalanced backtick as plain text', () => {
    expect(splitCodeSpans('It printed ` and stopped')).toEqual([
      { code: false, text: 'It printed ` and stopped' },
    ]);
    expect(splitCodeSpans('`a` then a lone `')).toEqual([
      { code: true, text: 'a' },
      { code: false, text: ' then a lone `' },
    ]);
  });
  it('does not turn empty backticks into a span', () => {
    expect(splitCodeSpans('two `` ticks')).toEqual([{ code: false, text: 'two `` ticks' }]);
  });
});

describe('FeedbackText', () => {
  it('shows a code span as <code> without backticks', () => {
    const out = text('Use `pwd` here');
    expect(out).toContain('Use ');
    expect(out).toMatch(/<code[^>]*>pwd<\/code>/);
    expect(out).not.toContain('`');
  });
  it('never turns learner output into elements', () => {
    for (const hostile of [
      '<script>alert(1)</script>',
      '<img src=x onerror=alert(1)>',
      '**bold**',
      '_em_',
      '[x](https://example.com/y)',
      '![i](https://example.com/i.png)',
      '# heading',
      '- item',
    ]) {
      const plain = text(`Your program printed ${hostile} today.`);
      expect(plain).not.toMatch(/<(script|img|strong|em|a|h1|ul|li)[\s>]/);
      expect(plain).not.toContain('<code');
      // the text survives, escaped
      expect(plain).toContain(
        hostile.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
      );
    }
  });
  it('keeps markup inside a code span as text', () => {
    const out = text('Printed `<script>alert(1)</script>` and `**bold**` and `[x](y)`.');
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(out).toContain('**bold**');
    expect(out).toContain('[x](y)');
    expect(out).not.toMatch(/<(script|strong|a)[\s>]/);
  });
  it('does not crash on unbalanced or repeated backticks', () => {
    for (const odd of ['`', '``', '```', '`a', 'a`', '`a`b`', '`` `', 'x ``` y ``` z']) {
      expect(() => text(odd)).not.toThrow();
    }
  });
});

describe('code feedback from the real grader', () => {
  it('shows "Expected `...` but your program printed `...`" as code, not raw backticks', async () => {
    const result = await codeResult(['hello, playwright!']);
    const message = result.requirements[0]!.message;
    expect(message).toContain('`Hello, Playwright!`'); // the backend really sends backticks
    const out = html(<ResultPanel result={result} />);
    expect(out).toMatch(/<code[^>]*>Hello, Playwright!<\/code>/);
    expect(out).toMatch(/<code[^>]*>hello, playwright!<\/code>/);
    expect(out).toContain('Check capital letters.');
    expect(out).not.toContain('`');
    // exactly the two spans: the e2e journey spec asserts the same two <code> elements
    expect(out.match(/<code/g)).toHaveLength(2);
  });
  it('renders a learner line that contains a backtick or markup as text', async () => {
    for (const printed of ['a`b', '`', '`x`', '<script>alert(1)</script>', '**bold**', '[x](y)']) {
      const result = await codeResult([printed]);
      expect(() => html(<ResultPanel result={result} />)).not.toThrow();
      const out = html(<ResultPanel result={result} />);
      expect(out).not.toMatch(/<(script|strong|a)[\s>]/);
    }
    const out = html(<ResultPanel result={await codeResult(['<script>alert(1)</script>'])} />);
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
  it('keeps the program output in the expected and actual boxes literal', async () => {
    const out = html(<ResultPanel result={await codeResult(['a`b`c'])} />);
    expect(out).toContain('a`b`c'); // <pre>: exactly what the program printed
  });
  it('labels the boxes "Expected" and "Your output" by default', async () => {
    const out = html(<ResultPanel result={await codeResult(['nope'])} />);
    expect(out).toContain('Expected');
    expect(out).toContain('Your output');
  });
});

describe('error explanations from the real explainer', () => {
  const errors = syntaxErrors;

  it('ResultPanel shows the explanation with code spans', async () => {
    const result = { ...(await codeResult(['x'])), errors: errors() };
    expect(result.errors[0]!.explanation).toContain('`(`');
    const out = html(<ResultPanel result={result} />);
    expect(out).toMatch(/<code[^>]*>\(<\/code>/);
    expect(out).toMatch(/<code[^>]*>\)<\/code>/);
    expect(out).not.toContain('`');
  });
  it('RunOutput shows the explanation with code spans', () => {
    const out = html(
      <RunOutput run={{ outcome: 'syntax-error', logs: [], errors: errors(), durationMs: 1 }} />,
    );
    expect(out).toMatch(/<code[^>]*>\(<\/code>/);
    expect(out).not.toContain('`');
  });
  it('shows a ReferenceError explanation that names the learner word as code', () => {
    const explanation = explainError('ReferenceError', 'Console is not defined');
    const out = text(explanation);
    expect(out).toMatch(/<code[^>]*>Console<\/code>/);
    expect(out).not.toContain('`');
  });
  it('shows a learner identifier with a backtick and markup as text', () => {
    // The name comes from the learner's program, so it may hold anything.
    const out = text(explainError('ReferenceError', '<b>x</b> is not defined'));
    expect(out).not.toMatch(/<b>/);
    expect(out).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(() => text(explainError('ReferenceError', 'a`b is not defined'))).not.toThrow();
  });
});

// ---- Quiz feedback -------------------------------------------------------------------------

describe('quiz feedback from the real grader', () => {
  it('shows question text and feedback as code, not raw backticks', () => {
    const result = quizResult([['b'], ['node report.js']]);
    expect(result.requirements[0]!.message).toContain('`ls`');
    const out = html(<ResultPanel result={result} />);
    expect(out).toMatch(/<code[^>]*>ls<\/code>/);
    expect(out).toMatch(/<code[^>]*>pwd<\/code>/);
    // the only backticks left are the ones inside the literal answer boxes
    const withoutPre = out.replace(/<pre[\s\S]*?<\/pre>/g, '');
    expect(withoutPre).not.toContain('`');
  });
  it('uses "Correct answer" and "Your answer" when the caller asks for them', () => {
    const out = html(
      <ResultPanel
        result={quizResult([['b'], ['node nope.js']])}
        answerLabels={{ expected: 'Correct answer', actual: 'Your answer' }}
      />,
    );
    expect(out).toContain('Correct answer');
    expect(out).toContain('Your answer');
    expect(out).not.toContain('Your output');
    expect(out).not.toContain('>Expected<');
  });
  it('a quiz answer with a backtick or markup stays text', () => {
    const result = quizResult([['b'], ['<script>x</script> `**not bold**`']]);
    const out = html(
      <ResultPanel
        result={result}
        answerLabels={{ expected: 'Correct answer', actual: 'Your answer' }}
      />,
    );
    expect(out).not.toMatch(/<(script|strong)[\s>]/);
    expect(out).toContain('&lt;script&gt;x&lt;/script&gt;');
  });
});

// ---- Assessment results --------------------------------------------------------------------

describe('assessment result items', () => {
  const result = {
    attemptId: 'att-1',
    assessment: {
      id: 'getting-started-assessment',
      title: 'Assessment',
      moduleId: 'm',
      moduleTitle: 'M',
      passPercent: 70,
      questionCount: 1,
      exerciseCount: 0,
    },
    scorePercent: 0,
    passed: false,
    submittedAt: '2026-12-28T10:00:00.000Z',
    items: [
      {
        itemId: 'q-single',
        kind: 'question' as const,
        title: 'Which command prints the folder you are in? Use `pwd` or `ls`.',
        correct: false,
        earned: 0,
        possible: 1,
        feedback: '',
        explanation: 'Because.',
        competencyIds: ['c'],
      },
    ],
    recommendations: [],
  };
  it('shows the item title and feedback with code spans', () => {
    const quiz = quizResult([['b'], ['x']]);
    const feedback = quiz.requirements[0]!.message;
    const out = html(
      <AssessmentResultView result={{ ...result, items: [{ ...result.items[0]!, feedback }] }} />,
    );
    expect(out).toMatch(/<code[^>]*>pwd<\/code>/);
    expect(out).toMatch(/<code[^>]*>ls<\/code>/);
    expect(out).not.toContain('`');
  });
  it('shows the recommendation reason with code spans', () => {
    const out = html(
      <AssessmentResultView
        result={{
          ...result,
          recommendations: [
            {
              kind: 'lesson',
              id: 'l-one',
              title: 'Lesson one',
              reason: 'Review this lesson: you missed "Type `node report.js`".',
            },
          ],
        }}
      />,
    );
    expect(out).toMatch(/<code[^>]*>node report.js<\/code>/);
  });
});

describe('error states', () => {
  it('shows the network message with `npm start` as code', () => {
    const out = html(
      <ErrorState
        error={
          new ApiError(
            0,
            'NETWORK',
            "Can't reach the academy server. Is `npm start` still running in your terminal?",
          )
        }
      />,
    );
    expect(out).toMatch(/<code[^>]*>npm start<\/code>/);
    expect(out).not.toContain('`');
  });
});
