// Logic behind the lesson workspace review fixes, tested without a DOM (no jsdom here). The
// interactive behaviour (focus, shortcuts, layout) is checked in a browser against a build.
import type { Block, ExerciseStateDto, LessonResponse, PublicQuizExercise } from '@academy/shared';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { focusTarget } from '../src/components/ConfirmDialog.tsx';
import { QuizExercise } from '../src/components/exercise/QuizExercise.tsx';
import { hintButtonLabel } from '../src/components/exercise/useExerciseHelp.tsx';
import { BlockRenderer } from '../src/pages/lesson/BlockRenderer.tsx';
import { withProgress, workspaceGroups } from '../src/pages/lesson/workspace.ts';

const html = (el: React.ReactElement) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>);
const noop = () => undefined;

describe('ConfirmDialog focusTarget', () => {
  const el = (over: { isConnected?: boolean; disabled?: boolean; body?: boolean } = {}) => ({
    isConnected: over.isConnected ?? true,
    matches: (selector: string) =>
      selector === ':disabled' ? !!over.disabled : selector === 'body' ? !!over.body : false,
  });

  it('returns focus to the control that opened the dialog', () => {
    const opener = el();
    expect(focusTarget([opener, el()])).toBe(opener);
  });
  it('uses the fallback when the opener is gone, disabled, or was the page body', () => {
    const fallback = el();
    expect(focusTarget([el({ isConnected: false }), fallback])).toBe(fallback);
    expect(focusTarget([el({ disabled: true }), fallback])).toBe(fallback);
    expect(focusTarget([el({ body: true }), fallback])).toBe(fallback);
    expect(focusTarget([null, fallback])).toBe(fallback);
  });
  it('gives up rather than focusing something that cannot take focus', () => {
    expect(focusTarget([el({ disabled: true }), undefined])).toBeUndefined();
    expect(focusTarget([el({ isConnected: false }), el({ isConnected: false })])).toBeUndefined();
  });
});

describe('lesson progress responses', () => {
  const lesson = (id: string, lastStepIndex: number): LessonResponse => ({
    lesson: {
      id,
      moduleId: 'm',
      order: 1,
      title: id,
      summary: 's',
      objectives: ['o'],
      estimatedMinutes: 1,
      competencyIds: ['c'],
      steps: [{ kind: 'learn', title: 't', blocks: [{ type: 'markdown', markdown: 'x' }] }],
    },
    module: { id: 'm', title: 'M' },
    progress: {
      lessonId: id,
      status: 'not-started',
      lastStepIndex,
      timeSpentSec: 0,
      completedAt: null,
    },
    exercises: [],
    unmetPrerequisites: [],
    previousLessonId: null,
    nextLessonId: null,
  });
  const progressA = {
    lessonId: 'lesson-a',
    status: 'in-progress' as const,
    lastStepIndex: 3,
    timeSpentSec: 0,
    completedAt: null,
  };

  it('applies a response to the lesson it was sent for', () => {
    expect(withProgress(lesson('lesson-a', 0), 'lesson-a', progressA)?.progress).toEqual(progressA);
  });
  it("ignores lesson A's late response once lesson B is on screen", () => {
    const b = lesson('lesson-b', 0);
    expect(withProgress(b, 'lesson-a', progressA)).toBe(b);
  });
  it('ignores a response while the next lesson is still loading', () => {
    expect(withProgress(undefined, 'lesson-a', progressA)).toBeUndefined();
  });
});

describe('workspace layout', () => {
  const md = (markdown: string): Block => ({ type: 'markdown', markdown });
  const ex = (exerciseId: string): Block => ({ type: 'exercise', exerciseId });
  const code = new Set(['code-one', 'code-two']);
  const shape = (blocks: Block[]) =>
    workspaceGroups(blocks, code)?.map(
      (g) => `${g.column}:${g.blocks.map((b) => b.index).join(',')}`,
    );

  it('keeps a step without a code exercise in one column, quizzes included', () => {
    expect(workspaceGroups([md('a'), ex('quiz-one'), md('b')], code)).toBeUndefined();
  });
  it('puts code exercises in the panel column and keeps the authored order', () => {
    expect(shape([md('a'), ex('code-one')])).toEqual(['content:0', 'panel:1']);
    expect(shape([md('a'), md('b'), ex('code-one'), md('c'), md('d')])).toEqual([
      'content:0,1',
      'panel:2',
      'content:3,4',
    ]);
    expect(shape([md('a'), ex('code-one'), ex('code-two'), ex('quiz-one')])).toEqual([
      'content:0',
      'panel:1,2',
      'content:3',
    ]);
  });
  it('renders the panel beside the content only from lg, in DOM order', () => {
    const out = html(
      <BlockRenderer
        blocks={[md('Intro text'), ex('code-one'), md('After text')]}
        codeExerciseIds={code}
      />,
    );
    expect(out).toContain('lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]');
    const intro = out.indexOf('Intro text');
    const panel = out.indexOf('lg:col-start-2');
    const after = out.indexOf('After text');
    expect(intro).toBeGreaterThan(-1);
    expect(intro).toBeLessThan(panel);
    expect(panel).toBeLessThan(after);
    expect(out.match(/lg:col-start-1/g)).toHaveLength(2);
  });
  it('renders other steps as a single stack, as before', () => {
    const out = html(<BlockRenderer blocks={[md('Only text')]} codeExerciseIds={code} />);
    expect(out).not.toContain('lg:grid');
    expect(out).toContain('Only text');
  });
});

describe('quiz hints and solution', () => {
  const quiz: PublicQuizExercise = {
    id: 'quiz-one',
    version: 1,
    title: 'Quiz One',
    prompt: 'Answer.',
    difficulty: 1,
    competencyIds: ['c'],
    acceptanceCriteria: [{ id: 'score', text: 'Answer both.' }],
    hintCount: 2,
    kind: 'quiz',
    questionIds: ['q-one'],
    passPercent: 50,
  };
  const state = (over: Partial<ExerciseStateDto> = {}): ExerciseStateDto => ({
    exerciseId: 'quiz-one',
    status: 'not-started',
    attempts: 0,
    hintsRevealed: [],
    draftCode: null,
    bestScore: null,
    solution: {
      available: false,
      requiresConfirmation: false,
      reason: 'The solution unlocks after you pass.',
    },
    ...over,
  });
  const render = (s: ExerciseStateDto) =>
    html(
      <QuizExercise
        exercise={quiz}
        questions={[
          {
            id: 'q-one',
            kind: 'single',
            variantIndex: 0,
            prompt: 'Pick one',
            options: [{ id: 'a', text: 'A' }],
            competencyIds: ['c'],
          },
        ]}
        state={s}
        onState={noop}
        onTryAgain={noop}
        refreshing={false}
      />,
    );

  it('labels the hint button the way code exercises do', () => {
    expect(hintButtonLabel(0, 2)).toBe('Show hint 1 of 2');
    expect(hintButtonLabel(1, 2)).toBe('Show hint 2 of 2');
    expect(hintButtonLabel(2, 2)).toBe('All hints shown');
  });
  it('offers a hint and a locked solution with the reason', () => {
    const out = render(state());
    expect(out).toContain('Check answers');
    expect(out).toContain('>Show hint 1 of 2</button>');
    expect(out).toMatch(/<button type="button" class="[^"]*" disabled="">Show solution<\/button>/);
    expect(out).toContain('The solution unlocks after you pass.');
  });
  it('shows revealed hints and unlocks the solution button', () => {
    const out = render(
      state({
        hintsRevealed: [
          { index: 0, markdown: 'First hint.' },
          { index: 1, markdown: 'Second hint.' },
        ],
        solution: { available: true, requiresConfirmation: true, reason: 'You saw every hint.' },
      }),
    );
    expect(out).toMatch(/disabled="">All hints shown<\/button>/);
    expect(out).toMatch(/<button type="button" class="[^"]*">Show solution<\/button>/);
    expect(out).toContain('Hint 1');
    expect(out).toContain('Second hint.');
    expect(out).not.toContain('You saw every hint.');
  });
});
