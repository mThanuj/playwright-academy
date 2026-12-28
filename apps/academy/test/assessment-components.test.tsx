// Server-render smoke tests for the assessment and reference UI: they check the copy and
// structure that the end-to-end tests locate elements by.
import type { AssessmentResultResponse, EvaluationResult } from '@academy/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { headingLevel, Markdown } from '../src/components/Markdown.tsx';
import { AssessmentResultView } from '../src/pages/assessment/AssessmentResultView.tsx';

const html = (el: React.ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);

const codeResult: EvaluationResult = {
  status: 'passed',
  score: { percent: 100, breakdown: [] },
  requirements: [],
  errors: [],
  logs: [],
  findings: [],
  recommendations: [],
  limitations: [],
};

const result = (over: Partial<AssessmentResultResponse>): AssessmentResultResponse => ({
  attemptId: 'attempt-1',
  assessment: {
    id: 'getting-started-assessment',
    title: 'Getting started assessment',
    moduleId: 'getting-started',
    moduleTitle: 'Getting started',
    passPercent: 70,
    questionCount: 1,
    exerciseCount: 1,
  },
  scorePercent: 100,
  passed: true,
  submittedAt: '2026-12-25T12:00:00Z',
  items: [
    {
      itemId: 'q-one',
      kind: 'question',
      title: 'Print the folder',
      correct: true,
      earned: 1,
      possible: 1,
      feedback: 'Well done.',
      explanation: 'Because `pwd` prints it.',
      competencyIds: ['c-one'],
    },
    {
      itemId: 'ex-one',
      kind: 'exercise',
      title: 'Print a checklist',
      correct: false,
      earned: 0,
      possible: 2,
      feedback: 'Close.',
      explanation: '',
      competencyIds: ['c-one'],
      result: codeResult,
    },
  ],
  recommendations: [
    { kind: 'reference', id: 'glossary', title: 'Glossary', reason: 'Review the terms.' },
  ],
  ...over,
});

describe('AssessmentResultView', () => {
  it('announces a pass and marks each item', () => {
    const out = html(<AssessmentResultView result={result({})} />);
    expect(out).toContain('Passed: 100%');
    expect(out).toContain('Correct');
    expect(out).toContain('Not correct');
    expect(out).toContain('1 of 1 points');
    expect(out).toContain('0 of 2 points');
    expect(out).toContain('href="/reference/glossary"');
    expect(out).toContain('Back to the curriculum');
  });
  it('uses a distinct heading for the code check so "Passed: n%" stays unique', () => {
    const out = html(<AssessmentResultView result={result({})} />);
    expect(out.match(/>Passed: 100%</g)).toHaveLength(1);
    expect(out).toContain('Code check: Passed: 100%');
  });
  it('explains a miss with the pass mark', () => {
    const out = html(<AssessmentResultView result={result({ scorePercent: 40, passed: false })} />);
    expect(out).toContain('Not yet passed: 40% (pass mark 70%)');
  });
  it('retakes in place with a button, or by link when the page has no handler', () => {
    const noop = () => undefined;
    const button = /<button type="button"[^>]*>Retake assessment<\/button>/;
    expect(html(<AssessmentResultView result={result({})} onRetake={noop} />)).toMatch(button);
    expect(html(<AssessmentResultView result={result({})} />)).toContain(
      'href="/assessments/getting-started-assessment"',
    );
  });
  it('shows "Starting…" and stays focusable while a retake is starting', () => {
    const noop = () => undefined;
    const idle = html(<AssessmentResultView result={result({})} onRetake={noop} />);
    expect(idle).not.toContain('aria-disabled="');
    const busy = html(<AssessmentResultView result={result({})} onRetake={noop} starting />);
    expect(busy).toMatch(/<button type="button"[^>]*aria-disabled="true"[^>]*>Starting…<\/button>/);
    expect(busy).not.toMatch(/<button[^>]*\sdisabled[\s=>]/); // not truly disabled: keeps focus
    expect(busy).not.toContain('Retake assessment</button>');
  });
});

describe('Markdown headingIds', () => {
  const md = '# Terminal & Node\n\n## `pwd` command\n\n## `pwd` command\n';
  it('gives headings unique slugified ids when asked', () => {
    const out = html(<Markdown headingIds>{md}</Markdown>);
    expect(out).toContain('id="terminal-node"');
    expect(out).toContain('id="pwd-command"');
    expect(out).toContain('id="pwd-command-2"');
  });
  it('leaves headings alone by default', () => {
    expect(html(<Markdown>{md}</Markdown>)).not.toContain('id=');
  });
  it('shifts headings down a level without leaking the syntax-tree node into the DOM', () => {
    const out = html(<Markdown>{'# A\n\n## B\n\n### C\n\n#### D\n\n##### E\n\n[x](/y)'}</Markdown>);
    for (const h of ['<h2>A</h2>', '<h3>B</h3>', '<h4>C</h4>', '<h5>D</h5>', '<h6>E</h6>'])
      expect(out).toContain(h);
    expect(out).not.toContain('node=');
  });
  it('renders reference pages without the offset, so ## is an h2 under the page h1', () => {
    const out = html(
      <Markdown headingIds headingOffset={0}>
        {'## A\n\n### Absolute path\n\n#### Deeper'}
      </Markdown>,
    );
    expect(out).toContain('<h2 id="a">A</h2>');
    expect(out).toContain('<h3 id="absolute-path">Absolute path</h3>');
    expect(out).toContain('<h4 id="deeper">Deeper</h4>');
    expect(out).not.toContain('node=');
  });
  it('maps Markdown depth to a heading level that never takes the page h1', () => {
    expect([1, 2, 3, 4, 5, 6].map((d) => headingLevel(d, 1))).toEqual([2, 3, 4, 5, 6, 6]);
    expect([1, 2, 3, 4, 5, 6].map((d) => headingLevel(d, 0))).toEqual([2, 2, 3, 4, 5, 6]);
  });
});
