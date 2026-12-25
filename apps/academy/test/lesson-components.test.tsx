// Server-render smoke tests: they check the labels and structure that the end-to-end tests
// locate elements by. Browser behaviour (typing, focus, Monaco) is covered by the e2e suite.
import type { EvaluationResult, PublicQuestion } from '@academy/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { Callout } from '../src/components/blocks/Callout.tsx';
import { QuestionField } from '../src/components/exercise/QuestionField.tsx';
import { ResultPanel } from '../src/components/exercise/ResultPanel.tsx';
import { RunOutput } from '../src/components/exercise/RunOutput.tsx';
import { FolderTreeDiagram } from '../src/diagrams/FolderTreeDiagram.tsx';
import { StepNav } from '../src/pages/lesson/StepNav.tsx';
import { TerminalSim } from '../src/widgets/terminal-sim/TerminalSim.tsx';

const noop = () => undefined;
const html = (el: React.ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);

const question = (over: Partial<PublicQuestion>): PublicQuestion => ({
  id: 'q-one',
  kind: 'single',
  variantIndex: 2,
  prompt: 'Which command prints the folder you are in?',
  competencyIds: ['c-one'],
  ...over,
});

describe('QuestionField', () => {
  it('exposes the question id and variant for the e2e tests', () => {
    const out = html(
      <QuestionField
        question={question({ options: [{ id: 'a', text: 'Use `pwd`' }] })}
        value={[]}
        onChange={noop}
        number={1}
      />,
    );
    expect(out).toContain('data-question-id="q-one"');
    expect(out).toContain('data-variant-index="2"');
    expect(out).toContain('Question 1');
  });
  it('renders option text without Markdown syntax in the label', () => {
    const out = html(
      <QuestionField
        question={question({ options: [{ id: 'a', text: 'Use `pwd`' }] })}
        value={[]}
        onChange={noop}
      />,
    );
    expect(out).toContain('type="radio"');
    expect(out).toContain('<code>pwd</code>');
    expect(out).not.toContain('`');
  });
  it('labels each answer type', () => {
    const multi = html(
      <QuestionField
        question={question({ kind: 'multi', options: [{ id: 'a', text: 'A' }] })}
        value={[]}
        onChange={noop}
      />,
    );
    expect(multi).toContain('Choose all that apply.');
    expect(multi).toContain('type="checkbox"');
    expect(
      html(<QuestionField question={question({ kind: 'fill-in' })} value={[]} onChange={noop} />),
    ).toContain('Your answer');
    expect(
      html(
        <QuestionField
          question={question({ kind: 'predict-output', code: 'console.log(1)' })}
          value={[]}
          onChange={noop}
        />,
      ),
    ).toContain('What will be printed? Put each line on its own line.');
  });
});

describe('ResultPanel', () => {
  const base: EvaluationResult = {
    status: 'failed',
    score: { percent: 0, breakdown: [] },
    requirements: [
      {
        criterionId: 'say-hello',
        text: 'Prints the greeting',
        status: 'not-met',
        message: 'Check capital letters.',
        expected: 'Hello, Playwright!',
        actual: 'hello, playwright!',
      },
    ],
    errors: [],
    logs: [{ stream: 'stdout', text: 'hello, playwright!', truncated: false }],
    findings: [],
    recommendations: [],
    limitations: ['It does not check your comments.'],
  };
  it('titles each status the way the e2e tests expect', () => {
    expect(html(<ResultPanel result={base} />)).toContain('Not yet: 0%');
    expect(
      html(
        <ResultPanel
          result={{ ...base, status: 'passed', score: { percent: 100, breakdown: [] } }}
        />,
      ),
    ).toContain('Passed: 100%');
    expect(html(<ResultPanel result={{ ...base, status: 'error' }} />)).toContain(
      'Something went wrong while checking',
    );
  });
  it('shows requirements, expected vs actual, output, limits and the report link', () => {
    const out = html(<ResultPanel result={base} submissionId="s1" />);
    expect(out).toContain('aria-label="Results"');
    expect(out).toContain('Not met');
    expect(out).toContain('Check capital letters.');
    expect(out).toContain('Expected');
    expect(out).toContain('Your output');
    expect(out).toContain('Program output');
    expect(out).toContain('What this check does not cover');
    expect(out).toContain('href="/results/s1"');
  });
});

describe('RunOutput', () => {
  it('says so when nothing was printed', () => {
    expect(
      html(<RunOutput run={{ outcome: 'ok', logs: [], errors: [], durationMs: 1 }} />),
    ).toContain('Your program finished without printing anything.');
  });
  it('marks error output, truncation and error lines', () => {
    const out = html(
      <RunOutput
        run={{
          outcome: 'runtime-error',
          logs: [{ stream: 'stderr', text: 'oops', truncated: true }],
          errors: [
            {
              kind: 'runtime-error',
              message: 'ReferenceError: x',
              explanation: 'x is not defined.',
              line: 3,
            },
          ],
          durationMs: 1,
        }}
      />,
    );
    expect(out).toContain('error output: ');
    expect(out).toContain('(output was cut off)');
    expect(out).toContain('on line 3');
  });
});

describe('lesson chrome', () => {
  it('labels steps as "{n}. {Kind}: {title}" and marks the current one', () => {
    const out = html(
      <StepNav
        steps={[
          { kind: 'learn', title: 'Welcome', blocks: [{ type: 'markdown', markdown: 'x' }] },
          {
            kind: 'guided',
            title: 'Your first program',
            blocks: [{ type: 'markdown', markdown: 'x' }],
          },
        ]}
        current={1}
        onSelect={noop}
      />,
    );
    expect(out).toContain('aria-label="Lesson steps"');
    expect(out).toContain('1. Learn: Welcome');
    expect(out).toContain('2. Guided practice: Your first program');
    expect(out).toContain('aria-current="step"');
    expect(out).toContain('Steps (2 of 2)');
  });
  it('gives callouts a note role and a spoken tone label', () => {
    const out = html(<Callout tone="warning" markdown="Careful." />);
    expect(out).toContain('role="note"');
    expect(out).toContain('Warning: ');
  });
});

describe('diagram and widget', () => {
  it('renders the folder tree as an ARIA tree with the selected path', () => {
    const out = html(<FolderTreeDiagram />);
    expect(out).toContain('role="tree"');
    expect(out).toContain('role="treeitem"');
    expect(out).toContain('aria-expanded="true"');
    expect(out).toContain('login.spec.js');
    expect(out).toContain('Selected: /home/learner');
    expect(out).toContain('Click a file or folder to see its path.');
  });
  it('renders the practice terminal with its welcome line and prompt', () => {
    const out = html(<TerminalSim />);
    expect(out).toContain('Practice terminal');
    expect(out).toContain('Nothing here touches your real computer. Type help to begin.');
    expect(out).toContain('learner@academy:~ $');
    expect(out).toContain('Type a command');
    expect(out).toContain('role="log"');
  });
});
