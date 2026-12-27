import { describe, expect, it } from 'vitest';
import type { PublicQuizExercise, QuestionDefinition, QuestionKey } from '@academy/shared';
import { QuizInputError, evaluateQuizSubmission, gradeQuestion } from '../src/index.ts';

const single: QuestionDefinition = {
  id: 'q-single',
  version: 1,
  kind: 'single',
  competencyIds: ['c'],
  variants: [
    {
      prompt: 'Pick b',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
    },
    {
      prompt: 'Pick a',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
    },
  ],
};
const singleKey: QuestionKey = {
  questionId: 'q-single',
  variants: [
    {
      correct: ['b'],
      optionExplanations: { a: 'A is not it.', b: 'B is right.' },
      explanation: 'Because b.',
    },
    {
      correct: ['a'],
      optionExplanations: { a: 'A is right.', b: 'B is not it.' },
      explanation: 'Because a.',
    },
  ],
};
const multi: QuestionDefinition = {
  id: 'q-multi',
  version: 1,
  kind: 'multi',
  competencyIds: ['c'],
  variants: [
    {
      prompt: 'Pick a and c',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
        { id: 'c', text: 'C' },
      ],
    },
  ],
};
const multiKey: QuestionKey = {
  questionId: 'q-multi',
  variants: [
    {
      correct: ['a', 'c'],
      optionExplanations: { a: 'A yes.', b: 'B no.', c: 'C yes.' },
      explanation: 'A and C.',
    },
  ],
};
const fill: QuestionDefinition = {
  id: 'q-fill',
  version: 1,
  kind: 'fill-in',
  competencyIds: ['c'],
  variants: [{ prompt: 'Command?' }],
};
const fillKey: QuestionKey = {
  questionId: 'q-fill',
  variants: [{ correct: ['pwd'], explanation: 'pwd prints the folder.' }],
};
const predict: QuestionDefinition = {
  id: 'q-predict',
  version: 1,
  kind: 'predict-output',
  competencyIds: ['c'],
  variants: [{ prompt: 'Output?', code: 'console.log(2 + 3)' }],
};
const predictKey: QuestionKey = {
  questionId: 'q-predict',
  variants: [{ correct: ['5'], explanation: '2 + 3 is 5.' }],
};

describe('gradeQuestion', () => {
  it('grades single choice per variant and explains the chosen wrong option', () => {
    expect(
      gradeQuestion(single, singleKey, { questionId: 'q-single', variantIndex: 0, answer: ['b'] })
        .correct,
    ).toBe(true);
    const wrong = gradeQuestion(single, singleKey, {
      questionId: 'q-single',
      variantIndex: 1,
      answer: ['b'],
    });
    expect(wrong.correct).toBe(false);
    expect(wrong.feedback).toContain('B is not it.');
    expect(wrong.explanation).toBe('Because a.');
    expect(wrong.correctAnswer).toEqual(['A']);
  });
  it('requires the exact set for multi-select and explains missed and extra options', () => {
    expect(
      gradeQuestion(multi, multiKey, { questionId: 'q-multi', variantIndex: 0, answer: ['c', 'a'] })
        .correct,
    ).toBe(true);
    const r = gradeQuestion(multi, multiKey, {
      questionId: 'q-multi',
      variantIndex: 0,
      answer: ['a', 'b'],
    });
    expect(r.correct).toBe(false);
    expect(r.feedback).toContain('B no.');
    expect(r.feedback).toContain('C yes.');
  });
  it('normalizes fill-in answers: case, surrounding and repeated spaces', () => {
    expect(
      gradeQuestion(fill, fillKey, { questionId: 'q-fill', variantIndex: 0, answer: ['  PWD '] })
        .correct,
    ).toBe(true);
  });
  it('accepts multi-line predict-output answers with Windows line endings and stray spaces', () => {
    const twoLines: QuestionDefinition = {
      id: 'q-two',
      version: 1,
      kind: 'predict-output',
      competencyIds: ['c'],
      variants: [{ prompt: 'Output?', code: 'console.log("Login")\nconsole.log("passed")' }],
    };
    const twoKey: QuestionKey = {
      questionId: 'q-two',
      variants: [{ correct: ['Login\npassed'], explanation: 'Two lines.' }],
    };
    expect(
      gradeQuestion(twoLines, twoKey, {
        questionId: 'q-two',
        variantIndex: 0,
        answer: ['Login  \r\n passed\n'],
      }).correct,
    ).toBe(true);
    expect(
      gradeQuestion(twoLines, twoKey, {
        questionId: 'q-two',
        variantIndex: 0,
        answer: ['login\npassed'],
      }).correct,
    ).toBe(false);
  });
  it('keeps predict-output case-sensitive but trims spaces', () => {
    expect(
      gradeQuestion(predict, predictKey, {
        questionId: 'q-predict',
        variantIndex: 0,
        answer: [' 5 '],
      }).correct,
    ).toBe(true);
    expect(
      gradeQuestion(predict, predictKey, {
        questionId: 'q-predict',
        variantIndex: 0,
        answer: ['2 + 3'],
      }).correct,
    ).toBe(false);
  });
  it('treats a missing answer as incorrect with a clear message', () => {
    const r = gradeQuestion(fill, fillKey, undefined);
    expect(r.correct).toBe(false);
    expect(r.feedback).toMatch(/didn't answer/);
  });
  it('rejects an unknown variant index', () => {
    expect(() =>
      gradeQuestion(single, singleKey, { questionId: 'q-single', variantIndex: 7, answer: ['a'] }),
    ).toThrow(QuizInputError);
  });
});

describe('evaluateQuizSubmission', () => {
  const exercise: PublicQuizExercise = {
    kind: 'quiz',
    id: 'quiz-1',
    version: 1,
    title: 'Quiz',
    prompt: 'Answer',
    difficulty: 1,
    competencyIds: ['c'],
    acceptanceCriteria: [{ id: 'score', text: 'Answer at least 75% correctly' }],
    hintCount: 1,
    questionIds: ['q-single', 'q-multi', 'q-fill', 'q-predict'],
    passPercent: 75,
  };
  const questions = [single, multi, fill, predict];
  const keys = [singleKey, multiKey, fillKey, predictKey];

  it('passes at the threshold and reports one requirement per question', () => {
    const r = evaluateQuizSubmission({
      exercise,
      questions,
      keys,
      answers: [
        { questionId: 'q-single', variantIndex: 0, answer: ['b'] },
        { questionId: 'q-multi', variantIndex: 0, answer: ['a', 'c'] },
        { questionId: 'q-fill', variantIndex: 0, answer: ['pwd'] },
        { questionId: 'q-predict', variantIndex: 0, answer: ['6'] },
      ],
    });
    expect(r.status).toBe('passed');
    expect(r.score.percent).toBe(75);
    expect(r.requirements).toHaveLength(4);
    expect(r.requirements[0]).toMatchObject({ criterionId: 'q-single', status: 'met' });
    expect(r.requirements[3]).toMatchObject({
      criterionId: 'q-predict',
      status: 'not-met',
      expected: '5',
      actual: '6',
    });
  });

  it('compares the exact score with the pass mark and rounds only for display', () => {
    const ids = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'];
    const defs = ids.map((id) => ({ ...fill, id }));
    const defKeys = ids.map((questionId) => ({ ...fillKey, questionId }));
    const sixOfSeven = ids
      .slice(0, 6)
      .map((questionId) => ({ questionId, variantIndex: 0, answer: ['pwd'] }));
    const grade = (passPercent: number) =>
      evaluateQuizSubmission({
        exercise: { ...exercise, questionIds: ids, passPercent },
        questions: defs,
        keys: defKeys,
        answers: sixOfSeven,
      });
    // 6/7 is 85.71%, shown as 86%.
    expect(grade(86)).toMatchObject({ status: 'failed', score: { percent: 86 } });
    expect(grade(85)).toMatchObject({ status: 'passed', score: { percent: 86 } });
  });

  it('fails below the threshold', () => {
    const r = evaluateQuizSubmission({
      exercise,
      questions,
      keys,
      answers: [{ questionId: 'q-fill', variantIndex: 0, answer: ['pwd'] }],
    });
    expect(r.status).toBe('failed');
    expect(r.score.percent).toBe(25);
  });
});
